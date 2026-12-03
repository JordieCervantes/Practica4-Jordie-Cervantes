class Carrito {
  /**
   * @param {string} user
   * @param {{productId: string, quantity: number}[]} items
   */
  constructor(user, items = []) {
    this.user = user;
    this.items = items;
  }

  static createFromObject(obj) {
    let newCart = {};
    Object.assign(newCart, obj);

    // Compatibilidad con el formato anterior ({cart: [ids]}) por si el
    // archivo de datos todavia trae entradas del esquema viejo.
    let items = newCart.items;
    if (!Array.isArray(items) && Array.isArray(newCart.cart)) {
      items = newCart.cart.map((id) => ({ productId: id, quantity: 1 }));
    }

    return new Carrito(newCart.user, items ?? []);
  }
}

export default Carrito;
