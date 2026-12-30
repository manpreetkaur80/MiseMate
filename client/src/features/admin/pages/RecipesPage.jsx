import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Card, Page, Table } from '../components/ui.jsx';

const loader = async () => {
  const [recipes, menu, stock] = await Promise.all([admin.recipes(), admin.menu(), admin.inventory()]);
  return { recipes, menu: menu.filter((m) => m.isActive), stock };
};
const EMPTY = { ingredientId: '', quantityPerItem: '' };

export default function RecipesPage() {
  const load = useLoad(loader);
  const [menuItemId, setMenuItemId] = useState('');
  const [lines, setLines] = useState([EMPTY]);
  const [message, setMessage] = useState({});
  const d = load.data;
  const existing = d?.recipes.find((r) => r.menuItemId?._id === menuItemId);

  function choose(id) {
    setMenuItemId(id);
    setMessage({});
    const recipe = d.recipes.find((r) => r.menuItemId?._id === id);
    setLines(recipe ? recipe.ingredients.map((l) => ({ ingredientId: l.ingredientId?._id ?? '', quantityPerItem: l.quantityPerItem })) : [EMPTY]);
  }
  const change = (index, patch) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));

  async function save(e) {
    e.preventDefault();
    setMessage({});
    try {
      await admin.saveRecipe(existing ? { ingredients: lines } : { menuItemId, ingredients: lines }, existing?._id);
      await load.reload();
      setMessage({ ok: 'Recipe saved.' });
    } catch (err) {
      setMessage({ error: err.message });
    }
  }

  return (
    <Page title="Recipes" subtitle="Ingredient quantities for one portion of each dish." load={load}>{() => (
      <>
        <Card title="Edit a recipe">
          <form onSubmit={save}>
            <label>Dish
              <select value={menuItemId} onChange={(e) => choose(e.target.value)} required>
                <option value="">Choose a dish…</option>
                {d.menu.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
            </label>
            <p />
            {menuItemId && (
              <>
                {lines.map((line, i) => (
                  <div className="line" key={i}>
                    <select aria-label="Ingredient" required value={line.ingredientId} onChange={(e) => change(i, { ingredientId: e.target.value })}>
                      <option value="">Ingredient…</option>
                      {d.stock.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.unit})</option>)}
                    </select>
                    <input aria-label="Quantity per portion" placeholder="Qty per portion" type="number" step="0.001" min="0.001" required
                      value={line.quantityPerItem} onChange={(e) => change(i, { quantityPerItem: e.target.value })} />
                    <button type="button" className="small secondary" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, x) => x !== i))}>Remove</button>
                  </div>
                ))}
                <div className="row">
                  <button type="button" className="secondary" onClick={() => setLines([...lines, EMPTY])}>Add ingredient</button>
                  <button>Save recipe</button>
                  {message.ok && <span className="muted">{message.ok}</span>}
                </div>
                {message.error && <p className="error">{message.error}</p>}
              </>
            )}
          </form>
        </Card>
        <Card title="All recipes">
          <Table head={['Dish', 'Per portion', '']}
            rows={d.recipes.map((r) => [r._id, r.menuItemId?.name ?? 'Deleted dish',
              r.ingredients.map((l) => `${l.ingredientId?.name} ${l.quantityPerItem} ${l.ingredientId?.unit}`).join(', '),
              <button className="small secondary" onClick={() => choose(r.menuItemId?._id)}>Edit</button>])} />
          <p className="muted">Dishes without a recipe: {d.menu.filter((m) => !d.recipes.some((r) => r.menuItemId?._id === m._id)).map((m) => m.name).join(', ') || 'none'}</p>
        </Card>
      </>
    )}</Page>
  );
}
