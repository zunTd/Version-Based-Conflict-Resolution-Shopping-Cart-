import { useEffect, useMemo, useState } from "react";
import "./App.css";

import {
  getCarts,
  getNodes,
  addNode,
  addItem,
  updateQuantity,
  deleteItem,
  mergeCarts,
  resetCarts,
  resetSystem,
} from "./api";

const PRODUCTS = [
  {
    itemId: "P01",
    name: "iPhone 15",
    price: 20000000,
  },
  {
    itemId: "P02",
    name: "AirPods Pro",
    price: 5000000,
  },
  {
    itemId: "P03",
    name: "MacBook Air",
    price: 25000000,
  },
  {
    itemId: "P04",
    name: "Apple Watch",
    price: 9000000,
  },
];

function App() {
  const [carts, setCarts] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [clientNodes, setClientNodes] = useState([]);
  const [newNodeId, setNewNodeId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const orderedNodes = useMemo(() => {
    const visibleNodes = [...clientNodes];

    if (nodes.includes("server")) {
      visibleNodes.push("server");
    }

    return visibleNodes;
  }, [nodes, clientNodes]);

  async function loadAll() {
    try {
      setLoading(true);

      const [nodeData, cartData] = await Promise.all([getNodes(), getCarts()]);

      setNodes(nodeData.nodes);
      setClientNodes(nodeData.clientNodes);
      setCarts(cartData);
    } catch (error) {
      console.error(error);
      setMessage("Không tải được dữ liệu. Hãy kiểm tra backend port 5000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddNode() {
    try {
      const value = newNodeId.trim();

      if (!value) {
        setMessage("Vui lòng nhập tên node mới.");
        return;
      }

      const data = await addNode(value);
      setCarts(data);
      setNewNodeId("");

      const nodeData = await getNodes();
      setNodes(nodeData.nodes);
      setClientNodes(nodeData.clientNodes);

      setMessage(`Đã thêm node mới: ${value}. Node mới có storage JSON riêng.`);
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi thêm node mới.");
    }
  }

  async function handleAddOrUpdate(nodeId, product, quantity) {
    try {
      await addItem(nodeId, {
        itemId: product.itemId,
        name: product.name,
        price: product.price,
        quantity: Number(quantity),
      });

      await loadAll();

      setMessage(
        `${nodeId.toUpperCase()} thêm/cập nhật ${product.name}, số lượng ${quantity}.`
      );
    } catch (error) {
      console.error(error);
      setMessage(
        error.response?.data?.message || "Lỗi khi thêm/cập nhật sản phẩm."
      );
    }
  }

  async function handleUpdateQuantity(nodeId, product, quantity) {
    try {
      await updateQuantity(nodeId, product.itemId, Number(quantity));

      await loadAll();

      setMessage(
        `${nodeId.toUpperCase()} chỉnh số lượng ${product.name} thành ${quantity}.`
      );
    } catch (error) {
      console.error(error);
      setMessage(
        error.response?.data?.message ||
          "Lỗi khi chỉnh số lượng. Có thể sản phẩm chưa tồn tại trên node này."
      );
    }
  }

  async function handleDelete(nodeId, product) {
    try {
      await deleteItem(nodeId, product.itemId);

      await loadAll();

      setMessage(
        `${nodeId.toUpperCase()} đã xóa ${product.name}. Khi merge, DELETE sẽ thắng nếu xung đột với update cũ.`
      );
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi xóa sản phẩm.");
    }
  }

  async function handleMerge() {
    try {
      const data = await mergeCarts();
      setCarts(data);

      const nodeData = await getNodes();
      setNodes(nodeData.nodes);
      setClientNodes(nodeData.clientNodes);

      setMessage(
        "Đã Merge / Sync. Server merge tất cả client node và đồng bộ kết quả về từng node."
      );
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi merge.");
    }
  }

  async function handleReset() {
    try {
      const data = await resetCarts();
      setCarts(data);

      const nodeData = await getNodes();
      setNodes(nodeData.nodes);
      setClientNodes(nodeData.clientNodes);

      setMessage("Đã reset dữ liệu demo, giữ nguyên danh sách node hiện có.");
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi reset dữ liệu.");
    }
  }

  async function handleResetSystem() {
    try {
      const confirmed = window.confirm(
        "Bạn có chắc muốn reset toàn bộ hệ thống không?\nCác node đã thêm như tablet, desktop sẽ bị xóa."
      );

      if (!confirmed) {
        return;
      }

      const data = await resetSystem();
      setCarts(data);

      const nodeData = await getNodes();
      setNodes(nodeData.nodes);
      setClientNodes(nodeData.clientNodes);

      setMessage(
        "Đã reset toàn bộ hệ thống. Các node đã thêm bị xóa, chỉ còn Phone, Laptop và Server."
      );
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi reset toàn bộ hệ thống.");
    }
  }

  if (loading) {
    return <div className="loading">Loading carts...</div>;
  }

  if (!carts) {
    return (
      <div className="loading">
        <p>Không tải được dữ liệu.</p>
        <p>Hãy chạy backend trước:</p>
        <code>http://localhost:5000/api/carts</code>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="page-header">
        <h1>Shopping Cart Conflict Resolution</h1>
        <p>
          Mô phỏng nhiều node phân tán, mỗi node có storage riêng và Server merge
          tất cả node hiện có.
        </p>
      </header>

      <section className="global-actions">
        <button className="btn purple" onClick={handleMerge}>
          Merge / Sync tất cả node
        </button>

        <button className="btn gray" onClick={handleReset}>
          Reset dữ liệu
        </button>

        <button className="btn red" onClick={handleResetSystem}>
          Reset toàn bộ
        </button>

        <div className="add-node-box">
          <input
            value={newNodeId}
            placeholder="Nhập node mới, ví dụ: tablet"
            onChange={(event) => setNewNodeId(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleAddNode();
              }
            }}
          />

          <button className="btn cyan" onClick={handleAddNode}>
            Thêm node
          </button>
        </div>
      </section>

      {message && <div className="message">{message}</div>}

      <main className="cart-grid">
        {orderedNodes.map((nodeId) => (
          <NodeColumn
            key={nodeId}
            title={
              nodeId === "server"
                ? "Server Node / Merge Result"
                : `${formatNodeName(nodeId)} Node`
            }
            nodeId={nodeId}
            cart={carts[nodeId]}
            canEdit={nodeId !== "server"}
            onAddOrUpdate={handleAddOrUpdate}
            onUpdateQuantity={handleUpdateQuantity}
            onDelete={handleDelete}
          />
        ))}
      </main>
    </div>
  );
}

function NodeColumn({
  title,
  nodeId,
  cart,
  canEdit,
  onAddOrUpdate,
  onUpdateQuantity,
  onDelete,
}) {
  const [selectedItemId, setSelectedItemId] = useState("P01");
  const [quantity, setQuantity] = useState(1);

  const selectedProduct = PRODUCTS.find(
    (product) => product.itemId === selectedItemId
  );

  if (!cart) {
    return null;
  }

  return (
    <div className={`node-column ${nodeId}`}>
      <div className="node-header">
        <h2>{title}</h2>
        <span>{cart.nodeId}</span>
      </div>

      {canEdit && (
        <div className="control-box">
          <label>
            Sản phẩm
            <select
              value={selectedItemId}
              onChange={(event) => setSelectedItemId(event.target.value)}
            >
              {PRODUCTS.map((product) => (
                <option key={product.itemId} value={product.itemId}>
                  {product.itemId} - {product.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Số lượng
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>

          <div className="button-column">
            <button
              className="btn blue"
              onClick={() =>
                onAddOrUpdate(nodeId, selectedProduct, Number(quantity))
              }
            >
              Thêm / Cập nhật
            </button>

            <button
              className="btn orange"
              onClick={() =>
                onUpdateQuantity(nodeId, selectedProduct, Number(quantity))
              }
            >
              Chỉnh số lượng
            </button>

            <button
              className="btn red"
              onClick={() => onDelete(nodeId, selectedProduct)}
            >
              Xóa sản phẩm
            </button>
          </div>
        </div>
      )}

      {!canEdit && (
        <div className="server-note">
          Server không thao tác trực tiếp. Server merge tất cả client node khi bấm{" "}
          <strong>Merge / Sync</strong>.
        </div>
      )}

      <CartDisplay cart={cart} />
    </div>
  );
}

function CartDisplay({ cart }) {
  const items = cart?.items ? Object.values(cart.items) : [];
  const deletedItems = cart?.deletedItems
    ? Object.values(cart.deletedItems)
    : [];

  return (
    <div className="cart-display">
      <div className="state-section">
        <h3>Items</h3>

        {items.length === 0 ? (
          <p className="empty">Không có sản phẩm</p>
        ) : (
          <div className="item-list">
            {items.map((item) => (
              <div className="item-card" key={item.itemId}>
                <div className="item-top">
                  <strong>{item.name}</strong>
                  <span>{item.itemId}</span>
                </div>

                <p>Số lượng: {item.quantity}</p>
                <p>Giá: {Number(item.price).toLocaleString("vi-VN")} VND</p>
                <p>Cập nhật bởi: {item.lastUpdatedBy}</p>
                <p>UpdatedAt: {formatTime(item.updatedAt)}</p>

                {item.resurrectedAt && (
                  <p>ResurrectedAt: {formatTime(item.resurrectedAt)}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="state-section">
        <h3>Deleted Items / Tombstone</h3>

        {deletedItems.length === 0 ? (
          <p className="empty">Không có sản phẩm bị xóa</p>
        ) : (
          <div className="deleted-list">
            {deletedItems.map((item) => (
              <div className="deleted-card" key={item.itemId}>
                <strong>{item.itemId}</strong>
                <p>Xóa bởi: {item.deletedBy}</p>
                <p>DeletedAt: {formatTime(item.deletedAt)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="state-section">
        <h3>Version Vector</h3>

        <div className="version-vector">
          {Object.entries(cart.versionVector || {}).map(([node, version]) => (
            <span key={node}>
              {node}: <strong>{version}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatNodeName(nodeId) {
  return nodeId
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatTime(value) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleTimeString("vi-VN");
}

export default App;