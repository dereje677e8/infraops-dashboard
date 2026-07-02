// INFRA·OPS dashboard backend proxy
// Authenticates to Keystone, exposes simplified REST endpoints that
// the React dashboard consumes instead of mock data.

const express = require("express");
const axios = require("axios");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const {
  OS_AUTH_URL,
  OS_USERNAME,
  OS_PASSWORD,
  OS_PROJECT_NAME,
  OS_USER_DOMAIN_NAME = "Default",
  OS_PROJECT_DOMAIN_NAME = "Default",
  PORT = 4000,
} = process.env;

let cachedToken = null;
let tokenExpiry = 0;
let catalog = {};
let flavorCache = {};

async function getFlavor(flavorId) {
  if (flavorCache[flavorId]) return flavorCache[flavorId];
  try {
    const data = await osGet("compute", `/flavors/${flavorId}`);
    flavorCache[flavorId] = data.flavor;
    return data.flavor;
  } catch (e) {
    return null;
  }
}

// ─── Keystone auth ──────────────────────────────────────────────────────
async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const body = {
    auth: {
      identity: {
        methods: ["password"],
        password: {
          user: {
            name: OS_USERNAME,
            domain: { name: OS_USER_DOMAIN_NAME },
            password: OS_PASSWORD,
          },
        },
      },
      scope: {
        project: {
          name: OS_PROJECT_NAME,
          domain: { name: OS_PROJECT_DOMAIN_NAME },
        },
      },
    },
  };

  const resp = await axios.post(`${OS_AUTH_URL}/auth/tokens`, body, {
    headers: { "Content-Type": "application/json" },
  });

  cachedToken = resp.headers["x-subject-token"];
  // Tokens last 1 hour by default; refresh 5 min early
  tokenExpiry = Date.now() + 55 * 60 * 1000;

  catalog = {};
  for (const svc of resp.data.token.catalog) {
    const pub = svc.endpoints.find((e) => e.interface === "public");
    if (pub) catalog[svc.type] = pub.url;
  }

  return cachedToken;
}

async function osGet(serviceType, path) {
  const token = await getToken();
  const base = catalog[serviceType];
  if (!base) throw new Error(`No endpoint for service ${serviceType}`);
  const resp = await axios.get(`${base}${path}`, {
    headers: { "X-Auth-Token": token },
  });
  return resp.data;
}

// ─── Routes ─────────────────────────────────────────────────────────────

app.get("/api/instances", async (req, res) => {
  try {
    const data = await osGet("compute", "/servers/detail");
    const instances = await Promise.all(data.servers.map(async (s) => {
      const flavorId = s.flavor && s.flavor.id;
      const flavorObj = flavorId ? await getFlavor(flavorId) : null;
      const addrList = s.addresses && Object.values(s.addresses)[0];
      return {
        id: s.id,
        name: s.name,
        status: s.status,
        flavor: flavorObj ? flavorObj.name : "unknown",
        vcpus: flavorObj ? flavorObj.vcpus : null,
        ram: flavorObj ? flavorObj.ram : null,
        ip: addrList && addrList[0] ? addrList[0].addr : null,
        host: s["OS-EXT-SRV-ATTR:host"] || null,
        created: s.created,
        image: (s.image && s.image.id) || "n/a",
        network: s.addresses ? Object.keys(s.addresses)[0] : null,
      };
    }));
    res.json(instances);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/networks", async (req, res) => {
  try {
    const data = await osGet("network", "/v2.0/networks");
    const networks = data.networks.map((n) => ({
      id: n.id,
      name: n.name,
      status: n.status,
      subnets: n.subnets,
      shared: n.shared,
    }));
    res.json(networks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/volumes", async (req, res) => {
  try {
    const data = await osGet("volumev3", "/volumes/detail");
    const volumes = data.volumes.map((v) => ({
      id: v.id,
      name: v.name || v.id,
      size: v.size,
      status: v.status,
      attached_to: v.attachments?.[0]?.server_id || null,
      type: v.volume_type,
      created: v.created_at,
    }));
    res.json(volumes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/quotas", async (req, res) => {
  try {
    const token = await getToken();
    const projectId = await getProjectId();
    const compute = await osGet("compute", `/os-quota-sets/${projectId}/detail`);
    const volume = await osGet("volumev3", `/os-quota-sets/${projectId}?usage=true`);

    res.json({
      vcpus: {
        used: compute.quota_set.cores.in_use,
        total: compute.quota_set.cores.limit,
      },
      ram: {
        used: compute.quota_set.ram.in_use,
        total: compute.quota_set.ram.limit,
      },
      instances: {
        used: compute.quota_set.instances.in_use,
        total: compute.quota_set.instances.limit,
      },
      volumes: {
        used: volume.quota_set.volumes?.in_use ?? 0,
        total: volume.quota_set.volumes?.limit ?? 0,
      },
      storage: {
        used: volume.quota_set.gigabytes?.in_use ?? 0,
        total: volume.quota_set.gigabytes?.limit ?? 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/hypervisors", async (req, res) => {
  try {
    const data = await osGet("compute", "/os-hypervisors/detail");
    const hypervisors = data.hypervisors.map((h) => ({
      id: h.id,
      name: h.hypervisor_hostname,
      vcpus_used: h.vcpus_used,
      vcpus_total: h.vcpus,
      ram_used: h.memory_mb_used,
      ram_total: h.memory_mb,
      disk_used: h.local_gb_used,
      disk_total: h.local_gb,
      vms: h.running_vms,
      state: h.state,
    }));
    res.json(hypervisors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

let cachedProjectId = null;
async function getProjectId() {
  if (cachedProjectId) return cachedProjectId;
  const token = await getToken();
  const resp = await axios.get(`${OS_AUTH_URL}/auth/projects`, {
    headers: { "X-Auth-Token": token },
  });
  const proj = resp.data.projects.find((p) => p.name === OS_PROJECT_NAME);
  cachedProjectId = proj.id;
  return cachedProjectId;
}

app.listen(PORT, () => {
  console.log(`INFRA·OPS backend proxy listening on :${PORT}`);
});
