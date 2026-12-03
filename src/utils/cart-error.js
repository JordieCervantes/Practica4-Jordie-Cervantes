/**
 * Error de dominio para operaciones de carrito, con un codigo HTTP asociado
 * para que el controller solo tenga que hacer res.status(err.status)...
 */
class CartError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export default CartError;
