import { useEffect, useState } from "react";
import "./App.css";

import {
  getCarts,
  addItem,
  updateQuantity,
  deleteItem,
  mergeCarts,
  resetCarts,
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
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadCarts() {
    try {
      setLoading(true);
      const data = await getCarts();
      setCarts(data);
    } catch (error) {
      console.error(error);
      setMessage("Không tải được dữ liệu. Hãy kiểm tra backend port 5000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCarts();
  }, []);

  async function handleAddOrUpdate(nodeId, product, quantity) {
    try {
      await addItem(nodeId, {
        itemId: product.itemId,
        name: product.name,
        price: product.price,
        quantity: Number(quantity),
      });

      await loadCarts();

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

      await loadCarts();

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

      await loadCarts();

      setMessage(
        `${nodeId.toUpperCase()} đã xóa ${product.name}. Khi merge, DELETE sẽ thắng.`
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

      setMessage(
        "Đã Merge / Sync. Server nhận kết quả nhất quán và đồng bộ lại Phone, Laptop."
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
      setMessage("Đã reset toàn bộ dữ liệu demo.");
    } catch (error) {
      console.error(error);
      setMessage(error.response?.data?.message || "Lỗi khi reset.");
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
          Mô phỏng 2 thiết bị cập nhật giỏ hàng song song và Server merge kết
          quả.
        </p>
      </header>

      <section className="global-actions">
        <button className="btn purple" onClick={handleMerge}>
          Merge / Sync lên Server
        </button>

        <button className="btn gray" onClick={handleReset}>
          Reset
        </button>
      </section>

      {message && <div className="message">{message}</div>}

      <main className="cart-grid">
        <NodeColumn
          title="Phone Node"
          nodeId="phone"
          cart={carts.phone}
          canEdit
          onAddOrUpdate={handleAddOrUpdate}
          onUpdateQuantity={handleUpdateQuantity}
          onDelete={handleDelete}
        />

        <NodeColumn
          title="Laptop Node"
          nodeId="laptop"
          cart={carts.laptop}
          canEdit
          onAddOrUpdate={handleAddOrUpdate}
          onUpdateQuantity={handleUpdateQuantity}
          onDelete={handleDelete}
        />

        <NodeColumn
          title="Server Node / Merge Result"
          nodeId="server"
          cart={carts.server}
          canEdit={false}
        />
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
          Server không thao tác trực tiếp. Server chỉ hiển thị kết quả sau khi
          bấm <strong>Merge / Sync</strong>.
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

function formatTime(value) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleTimeString("vi-VN");
}

export default App;