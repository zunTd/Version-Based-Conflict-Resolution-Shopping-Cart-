function VersionVector({ versionVector }) {
  if (!versionVector) {
    return null;
  }

  return (
    <div className="version-box">
      <h4>Version Vector</h4>

      {Object.entries(versionVector).map(([node, version]) => (
        <div className="version-row" key={node}>
          <span>{node}</span>
          <strong>{version}</strong>
        </div>
      ))}
    </div>
  );
}

export default VersionVector;