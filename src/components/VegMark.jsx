export function VegMark({ veg }) {
  return (
    <span className={`vegmark ${veg ? "v" : "nv"}`} title={veg ? "Veg" : "Non-Veg"}>
      <i />
    </span>
  );
}
