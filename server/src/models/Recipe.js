import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true, unique: true },
  ingredients: [{
    _id: false,
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    quantityPerItem: { type: Number, required: true, min: 0 },
  }],
}, { timestamps: true });

export default mongoose.model('Recipe', schema);
