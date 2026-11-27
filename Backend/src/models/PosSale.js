const mongoose = require('mongoose');

const saleLineSchema = new mongoose.Schema(
  {
    inventoryItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const posSaleSchema = new mongoose.Schema(
  {
    arenaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Arena',
      required: true,
      index: true,
    },
    recordedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lines: { type: [saleLineSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, required: true, min: 0, default: 0 },
    taxAmount: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    // How the customer paid at the counter (card is taken on the arena's own card machine).
    paymentMethod: { type: String, enum: ['CASH', 'CARD'], default: 'CASH' },
    customer: {
      id: { type: String, default: 'GUEST-01' },
      name: { type: String, default: 'Walk-in Customer' },
      phone: { type: String, default: 'N/A' }
    },
  },
  { timestamps: true }
);

function toPublic(doc) {
  if (!doc) return null;
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    id: o._id.toString(),
    arenaId: String(o.arenaId),
    recordedByUserId: String(o.recordedByUserId),
    lines: o.lines,
    // Older sales recorded before tax tracking existed have no subtotal/tax split —
    // fall back to totalAmount so they still render sensibly.
    subtotal: o.subtotal ?? o.totalAmount,
    taxRate: o.taxRate ?? 0,
    taxAmount: o.taxAmount ?? 0,
    totalAmount: o.totalAmount,
    paymentMethod: o.paymentMethod || 'CASH',
    customer: o.customer || { id: 'GUEST-01', name: 'Walk-in Customer', phone: 'N/A' },
    createdAt: o.createdAt,
  };
}

posSaleSchema.statics.toPublic = toPublic;

module.exports = mongoose.model('PosSale', posSaleSchema);
