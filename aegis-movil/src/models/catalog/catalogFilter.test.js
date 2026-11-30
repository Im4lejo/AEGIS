import assert from "node:assert/strict";
import test from "node:test";
import { filterCatalogProducts } from "./catalogFilter.js";

const products = [
    { id: 1, categoria_id: 1, titulo: "Teléfono", descripcion: "Rojo", categoria: { nombre: "Celulares" } },
    { id: 2, categoria_id: 2, titulo: "Portátil", descripcion: "Compatible con celulares", categoria: { nombre: "Computadores" } },
    { id: 3, categoria_id: 1, titulo: "Funda", descripcion: "Azul", categoria: { nombre: "Celulares" } },
];

test("category filter matches the category ID, not mentions in other fields", () => {
    assert.deepEqual(filterCatalogProducts(products, "", "1").map((product) => product.id), [1, 3]);
    assert.deepEqual(filterCatalogProducts(products, "", "99"), []);
});

test("text searches are combined with a selected category", () => {
    assert.deepEqual(filterCatalogProducts(products, " ROJO ", "1").map((product) => product.id), [1]);
    assert.deepEqual(filterCatalogProducts(products, "rojo", "2"), []);
    assert.deepEqual(filterCatalogProducts(products, "celulares", "").map((product) => product.id), [1, 2, 3]);
    assert.equal(filterCatalogProducts(products, "", "").length, products.length);
});
