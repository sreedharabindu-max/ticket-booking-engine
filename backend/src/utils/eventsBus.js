const clients = new Set();

function addClient(res) {
  clients.add(res);
}

function removeClient(res) {
  clients.delete(res);
}

function broadcastInventoryChange(eventData = {}) {
  const payload = JSON.stringify({
    type: 'inventory_update',
    timestamp: new Date().toISOString(),
    ...eventData,
  });

  for (const res of clients) {
    try {
      res.write(`event: inventory_update\ndata: ${payload}\n\n`);
    } catch (_) {
      clients.delete(res);
    }
  }
}

function closeAllClients() {
  for (const res of clients) {
    try {
      res.end();
    } catch (_) {
      // ignore
    }
  }
  clients.clear();
}

function getClientCount() {
  return clients.size;
}

module.exports = {
  addClient,
  removeClient,
  broadcastInventoryChange,
  closeAllClients,
  getClientCount,
};
