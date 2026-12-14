const COLORS = {
  Red: "#d6403a", Green: "#2f9e5b", Blue: "#2f6fd6",
  Purple: "#8a4fd1", Black: "#3a3a3a", Yellow: "#e0b62c",
};

export default function ColorDots({ colors = [] }) {
  return (
    <span className="color-dots">
      {colors.map((c) => (
        <span key={c} className="dot" style={{ background: COLORS[c] || "#888" }} title={c} />
      ))}
    </span>
  );
}
