// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-analytics.js";
import { getFirestore, collection, addDoc, query, where, onSnapshot, orderBy, doc, deleteDoc } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDSG2EewEup1md7vSFYBSzk8ycNlqFmG0U", // REEMPLAZA CON TUS DATOS REALES
    authDomain: "contador-comisiones.firebaseapp.com", // REEMPLAZA CON TUS DATOS REALES
    projectId: "contador-comisiones", // REEMPLAZA CON TUS DATOS REALES
    storageBucket: "contador-comisiones.firebasestorage.app", // REEMPLAZA CON TUS DATOS REALES
    messagingSenderId: "341586890422", // REEMPLAZA CON TUS DATOS REALES
    appId: "1:341586890422:web:2c8511a61037cc24da6017", // REEMPLAZA CON TUS DATOS REALES
    measurementId: "G-5KM62G9JS0" // REEMPLAZA CON TUS DATOS REALES
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getFirestore(app);
console.log("Firebase conectado y Firestore listo!");

// --- REFERENCIAS A ELEMENTOS DEL DOM ---
const formVenta = document.getElementById('form-venta');
const nombreClienteInput = document.getElementById('nombre-cliente');
const productoVendidoInput = document.getElementById('producto-vendido');
const montoVentaInput = document.getElementById('monto-venta');
const comisionGanadaInput = document.getElementById('comision-ganada');
const observacionesInput = document.getElementById('observaciones');
const listaVentasDiv = document.getElementById('lista-ventas');
const totalComisionDiaSpan = document.getElementById('total-comision-dia');
const totalComisionMesSpan = document.getElementById('total-comision-mes');
const fechaActualSpan = document.getElementById('fecha-actual');
const modalConfirmacion = document.getElementById('modal-confirmacion');
const confirmDeleteBtn = document.getElementById('confirm-delete');
const cancelDeleteBtn = document.getElementById('cancel-delete');
const dolarPriceP = document.getElementById('dolar-price');

let ventaAEliminarId = null; 

// =================================================================================
// FUNCIÓN CORREGIDA PARA OBTENER EL VALOR EXACTO DE INFODOLAR.COM
// =================================================================================
const obtenerCotizacionInfoDolar = async () => {
    const targetUrl = 'https://www.infodolar.com/cotizacion-dolar-provincia-cordoba.aspx';
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;

    try {
        const response = await fetch(proxyUrl);
        if (!response.ok) throw new Error('No se pudo obtener la cotización desde el proxy.');
        
        const data = await response.json();
        const htmlContent = data.contents;
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');

        const allTables = doc.querySelectorAll('.cotizaciones');
        if (allTables.length >= 2) {
            const dolarBlueTable = allTables[1];
            
            // --- INICIO DE LA CORRECCIÓN FINAL ---
            // Corregido para apuntar a la TERCERA celda (Venta) en lugar de la segunda (Compra).
            const ventaElement = dolarBlueTable.querySelector('tbody tr:first-child td:nth-child(3)');
            // --- FIN DE LA CORRECCIÓN FINAL ---

            if (ventaElement) {
                const precioVenta = ventaElement.textContent.trim();
                dolarPriceP.textContent = precioVenta;
            } else {
                throw new Error("No se encontró la celda de venta en la tabla de Dólar Blue.");
            }
        } else {
            throw new Error("No se encontró la tabla de cotización de Dólar Blue.");
        }

    } catch (error) {
        console.error("Error al obtener cotización de InfoDolar:", error);
        dolarPriceP.textContent = "Error";
    }
};


// --- LÓGICA PARA GUARDAR VENTAS ---
formVenta.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombreCliente = nombreClienteInput.value;
    const productoVendido = productoVendidoInput.value;
    const montoVenta = parseFloat(montoVentaInput.value);
    const comisionGanada = parseFloat(comisionGanadaInput.value);
    const observacion = observacionesInput.value;
    if (!nombreCliente || !productoVendido || !montoVenta || !comisionGanada) {
        alert("Por favor, completa los campos obligatorios.");
        return;
    }
    try {
        await addDoc(collection(db, "ventas"), { cliente: nombreCliente, producto: productoVendido, monto: montoVenta, comision: comisionGanada, observacion: observacion, fecha: new Date() });
        formVenta.reset();
    } catch (error) {
        console.error("Error al guardar la venta: ", error);
        alert("Ocurrió un error al registrar la venta.");
    }
});

// --- LÓGICA PARA LEER Y MOSTRAR DATOS ---
const mostrarFechaActual = () => {
    const hoy = new Date();
    const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    fechaActualSpan.textContent = hoy.toLocaleDateString('es-ES', opciones);
};

const cargarVentasDelDia = () => {
    const hoy = new Date();
    const inicioDelDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0);
    const finDelDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 23, 59, 59);
    const q = query(collection(db, "ventas"), where("fecha", ">=", inicioDelDia), where("fecha", "<=", finDelDia), orderBy("fecha", "desc"));

    onSnapshot(q, (querySnapshot) => {
        listaVentasDiv.innerHTML = '';
        let totalComisionDia = 0;
        if (querySnapshot.empty) {
            listaVentasDiv.innerHTML = `<p class="mensaje-vacio">Aún no has registrado ventas hoy.</p>`;
        } else {
            querySnapshot.forEach((doc) => {
                const venta = doc.data();
                totalComisionDia += venta.comision;
                const horaVenta = venta.fecha.toDate().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
                let observacionHTML = venta.observacion ? `<p class="observacion">Obs: ${venta.observacion}</p>` : '';

                const ventaHTML = `
                    <div class="venta-item">
                        <div class="info">
                            <p class="producto">${venta.producto}</p>
                            <p class="cliente-hora">Cliente: ${venta.cliente} - ${horaVenta} hs</p>
                            ${observacionHTML}
                        </div>
                        <div class="comision-container">
                            <p class="comision">$ ${venta.comision.toFixed(2)}</p>
                            <svg class="delete-icon" data-id="${doc.id}" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"></path></svg>
                        </div>
                    </div>
                `;
                listaVentasDiv.innerHTML += ventaHTML;
            });
        }
        totalComisionDiaSpan.textContent = `$ ${totalComisionDia.toFixed(2)}`;
    });
};

const cargarTotalDelMes = () => {
    const hoy = new Date();
    const inicioDelMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const finDelMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0, 23, 59, 59);
    const qMes = query(collection(db, "ventas"), where("fecha", ">=", inicioDelMes), where("fecha", "<=", finDelMes));

    onSnapshot(qMes, (querySnapshot) => {
        let totalComisionMes = 0;
        querySnapshot.forEach((doc) => { totalComisionMes += doc.data().comision; });
        totalComisionMesSpan.textContent = `$ ${totalComisionMes.toFixed(2)}`;
    });
};

// --- LÓGICA PARA ELIMINAR VENTAS CON MODAL ---
listaVentasDiv.addEventListener('click', (e) => {
    const deleteIcon = e.target.closest('.delete-icon');
    if (deleteIcon) {
        ventaAEliminarId = deleteIcon.dataset.id;
        modalConfirmacion.classList.add('visible');
    }
});

const cerrarModal = () => {
    modalConfirmacion.classList.remove('visible');
    ventaAEliminarId = null;
};
cancelDeleteBtn.addEventListener('click', cerrarModal);
modalConfirmacion.addEventListener('click', (e) => {
    if (e.target === modalConfirmacion) {
        cerrarModal();
    }
});

confirmDeleteBtn.addEventListener('click', async () => {
    if (ventaAEliminarId) {
        try {
            const docRef = doc(db, 'ventas', ventaAEliminarId);
            await deleteDoc(docRef);
        } catch (error) {
            console.error("Error al eliminar la venta: ", error);
            alert("Ocurrió un error al eliminar la venta.");
        } finally {
            cerrarModal();
        }
    }
});

// --- LLAMADAS INICIALES ---
mostrarFechaActual();
cargarVentasDelDia();
cargarTotalDelMes();
obtenerCotizacionInfoDolar();

// Actualizar la cotización del dólar cada 10 minutos
setInterval(obtenerCotizacionInfoDolar, 600000);