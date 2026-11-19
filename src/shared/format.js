/** Display formatting shared by modules and presentation components. */
export const money=value=>`${new Intl.NumberFormat('en-US').format(value)} ₮`;
