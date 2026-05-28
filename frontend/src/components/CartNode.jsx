import VersionVector from "./VersionVector";

function CartNode({ title, cart, type, onAddItem, onDeleteItem }) {
  const items = cart?.items ? Object.values(cart.items) : [];
  const deletedItems = cart?.deletedItems ? Object.values(cart.deletedItems) : [];

  return (
    <div className={`cart-node ${type}`}>
      <h2>{title}</h2>

      <div className="section">
        <h3>Current Items</h3>

        {items.length === 0 ? (
          <p className="empty-text">No items in cart</p>
        ) : (
          <div className="item-list">
            {items.map((item) => (
              <div className="item-card" key={item.itemId}>
                <div>
                  <strong>{item.name}</strong>
                  <p>ID: {item.itemId}</p>
                  <p>Quantity: {item.quantity}</p>
                  <p>Price: {Number(item.price).toLocaleString("vi-VN")} VND</p>
                </div>

                {(type === "phone" || type === "laptop") && (
                  <button
                    className="btn delete"
                    onClick={() => onDeleteItem(type, item.itemId)}
                  >
                    Delete
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {(type === "phone" || type === "laptop") && (
        <div className="section">
          <h3>Quick Actions</h3>

          <button
            className="btn"
            onClick={() =>
              onAddItem(type, {
                itemId: "P01",
                name: "iPhone 15",
                price: 20000000,
                quantity: 1,
              })
            }
          >
            Add iPhone
          </button>

          <button
            className="btn"
            onClick={() =>
              onAddItem(type, {
                itemId: "P02",
                name: "AirPods Pro",
                price: 5000000,
                quantity: 1,
              })
            }
          >
            Add AirPods
          </button>

          <button
            className="btn"
            onClick={() =>
              onAddItem(type, {
                itemId: "P03",
                name: "MacBook Air",
                price: 25000000,
                quantity: 1,
              })
            }
          >
            Add MacBook
          </button>
        </div>
      )}

      <div className="section">
        <h3>Tombstone / Deleted Items</h3>

        {deletedItems.length === 0 ? (
          <p className="empty-text">No deleted items</p>
        ) : (
          <ul className="deleted-list">
            {deletedItems.map((item) => (
              <li key={item.itemId}>
                {item.itemId} deleted by {item.deletedBy}
              </li>
            ))}
          </ul>
        )}
      </div>

      <VersionVector versionVector={cart?.versionVector} />
    </div>
  );
}

export default CartNode;