import axios from "axios";

const API_BASE_URL = "http://localhost:5000/api";

export async function getNodes() {
  const response = await axios.get(`${API_BASE_URL}/nodes`);
  return response.data.data;
}

export async function addNode(nodeId) {
  const response = await axios.post(`${API_BASE_URL}/nodes`, {
    nodeId,
  });

  return response.data.data;
}

export async function getCarts() {
  const response = await axios.get(`${API_BASE_URL}/carts`);
  return response.data.data;
}

export async function addItem(nodeId, item) {
  const response = await axios.post(
    `${API_BASE_URL}/carts/${nodeId}/items`,
    item
  );

  return response.data.data;
}

export async function updateQuantity(nodeId, itemId, quantity) {
  const response = await axios.patch(
    `${API_BASE_URL}/carts/${nodeId}/items/${itemId}/quantity`,
    { quantity }
  );

  return response.data.data;
}

export async function deleteItem(nodeId, itemId) {
  const response = await axios.delete(
    `${API_BASE_URL}/carts/${nodeId}/items/${itemId}`
  );

  return response.data.data;
}

export async function mergeCarts() {
  const response = await axios.post(`${API_BASE_URL}/merge`);
  return response.data.data;
}

export async function resetCarts() {
  const response = await axios.post(`${API_BASE_URL}/reset`);
  return response.data.data;
}

export async function resetSystem() {
  const response = await axios.post(`${API_BASE_URL}/reset-system`);
  return response.data.data;
}