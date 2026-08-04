/* ════════════════════════════════════════════
   SPATIAL GRID — пространственный индекс для коллизий
════════════════════════════════════════════ */
class SpatialGrid {
  constructor(cell) { this.cell = cell; this.g = new Map(); }
  clear() { this.g.clear(); }
  _key(x, y) { return `${Math.floor(x/this.cell)},${Math.floor(y/this.cell)}`; }
  insert(o) { const k = this._key(o.x, o.y); if (!this.g.has(k)) this.g.set(k, []); this.g.get(k).push(o); }
  query(x, y, r) {
    const res = [], x0 = Math.floor((x-r)/this.cell), x1 = Math.floor((x+r)/this.cell),
          y0 = Math.floor((y-r)/this.cell), y1 = Math.floor((y+r)/this.cell);
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++) { const k = `${i},${j}`; if (this.g.has(k)) res.push(...this.g.get(k)); }
    return res;
  }
}