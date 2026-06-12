const fetch = require('node-fetch');

async function testImport() {
  const products = [
    { name: "Produto Teste 1", price: 10.50, cost: 5.00, stock: 10, category: "TESTE", barcode: "1234567890123" },
    { name: "Produto Teste 2", price: 25.00, cost: 15.00, stock: 5, category: "TESTE", barcode: "1234567890124" }
  ];

  try {
    const response = await fetch('http://localhost:8080/api/products/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products })
    });
    const result = await response.json();
    console.log('Import result:', result);
  } catch (err) {
    console.error('Error:', err.message);
  }
}

testImport();