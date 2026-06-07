import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

// SUPABASE
const SUPABASE_URL = "https://htfdnisdbpcubsllfyxa.supabase.co";
const SUPABASE_KEY = "sb_publishable_DXDgp0rhvyYw_gF8mdcIVg_QW1dJ9Jo";

const supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);

// DOM
const lista = document.getElementById("lista");
const alerta = document.getElementById("alerta");
const buscador = document.getElementById("buscador");

let productos = [];

// INICIO
document.addEventListener("DOMContentLoaded", () => {
    cargarProductos();
    eventos();
    realtime();
});

// EVENTOS
function eventos() {
    document.getElementById("agregarBtn")
        .addEventListener("click", agregarProducto);

    buscador.addEventListener("input", render);
}

// CARGAR
async function cargarProductos() {
    const { data, error } = await supabaseClient
        .from("stock")
        .select("*")
        .order("id");

    if (error) {
        console.error(error);
        return;
    }

    productos = data;
    render();
}

// AGREGAR
async function agregarProducto() {

    const nombre = document.getElementById("nombre").value.trim();
    const categoria = document.getElementById("categoria").value.trim();
    const cantidad = Number(document.getElementById("cantidad").value);

    if (!nombre || !categoria || isNaN(cantidad)) {
        alert("Completa todos los campos");
        return;
    }

    const { error } = await supabaseClient
        .from("stock")
        .insert([{ nombre, categoria, cantidad }]);

    if (error) {
        console.error(error);
        alert(error.message);
        return;
    }

    document.getElementById("nombre").value = "";
    document.getElementById("categoria").value = "";
    document.getElementById("cantidad").value = "";

    cargarProductos();
}

// ELIMINAR
async function eliminar(id) {
    await supabaseClient
        .from("stock")
        .delete()
        .eq("id", id);

    cargarProductos();
}

// MODIFICAR
async function modificar(id, cantidad) {
    await supabaseClient
        .from("stock")
        .update({ cantidad })
        .eq("id", id);

    cargarProductos();
}

// RENDER
function render() {

    const filtro = buscador.value.toLowerCase();
    lista.innerHTML = "";

    let bajos = [];

    productos
        .filter(p =>
            p.nombre.toLowerCase().includes(filtro) ||
            p.categoria.toLowerCase().includes(filtro)
        )
        .forEach(p => {

            if (p.cantidad <= 5) bajos.push(p.nombre);

            lista.innerHTML += `
            <div class="producto">
                <div>
                    <b>${p.nombre}</b><br>
                    ${p.categoria} - ${p.cantidad}
                </div>
                <div>
                    <button onclick="sumar(${p.id},${p.cantidad})">➕</button>
                    <button onclick="restar(${p.id},${p.cantidad})">➖</button>
                    <button onclick="eliminar(${p.id})">❌</button>
                </div>
            </div>
            `;
        });

    alerta.innerHTML = bajos.length
        ? "Stock bajo: " + bajos.join(", ")
        : "";

    alerta.classList.toggle("oculto", bajos.length === 0);
}

// GLOBALES
window.sumar = (id, c) => modificar(id, c + 1);
window.restar = (id, c) => modificar(id, Math.max(0, c - 1));
window.eliminar = eliminar;

// REALTIME
function realtime() {
    supabaseClient
        .channel("stock-realtime")
        .on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "stock"
        }, () => cargarProductos())
        .subscribe();
}

// EXCEL
window.exportarExcel = function () {
    const ws = XLSX.utils.json_to_sheet(productos);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock");
    XLSX.writeFile(wb, "stock.xlsx");
};

// WORD
window.exportarWord = function () {

    let html = `<h2>Stock</h2><table border="1">
    <tr><th>Producto</th><th>Categoria</th><th>Cantidad</th></tr>`;

    productos.forEach(p => {
        html += `<tr><td>${p.nombre}</td><td>${p.categoria}</td><td>${p.cantidad}</td></tr>`;
    });

    html += `</table>`;

    const blob = new Blob([html], { type: "application/msword" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "stock.doc";
    a.click();
};

// PDF PRO
window.exportarPDF = function () {

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("STOCK DE PRODUCTOS", 10, 10);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);

    let y = 25;

    doc.text("Producto", 10, 20);
    doc.text("Categoria", 80, 20);
    doc.text("Cantidad", 150, 20);

    doc.line(10, 22, 200, 22);

    productos.forEach(p => {

        doc.text(String(p.nombre), 10, y);
        doc.text(String(p.categoria), 80, y);
        doc.text(String(p.cantidad), 150, y);

        y += 10;

        if (y > 280) {
            doc.addPage();
            y = 20;
        }
    });

    doc.save("stock.pdf");
};