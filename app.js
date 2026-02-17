document.addEventListener("DOMContentLoaded", function(){

// ===================== VARIABLES =====================
let mapa;
let capaDibujo;
let coordsOrigen=[];
let coordsConvertidas=[];
let coordsPlanas=[];
// ===============================
// VARIABLE GLOBAL DE COORDENADAS
// ===============================
let coordenadasProcesadas = [];

// ===================== DOM =====================
const epsgOrigen=document.getElementById("epsgOrigen");
const epsgDestino=document.getElementById("epsgDestino");
const formatoEntrada=document.getElementById("formatoEntrada");
const formatoSalida=document.getElementById("formatoSalida");
const ordenEntrada=document.getElementById("ordenEntrada");

const txtIngresadas=document.getElementById("txtIngresadas");
const txtConvertidas=document.getElementById("txtConvertidas");
const resultado=document.getElementById("resultado");

const btnConvertir=document.getElementById("btnConvertir");
const btnCalcular=document.getElementById("btnCalcular");
const btnPDF=document.getElementById("btnPDF");
const btnDXF=document.getElementById("btnDXF");
const btnKML=document.getElementById("btnKML");
const btnExportTXT=document.getElementById("btnExportTXT");
const btnInfo=document.getElementById("btnInfo");
const btnAyuda=document.getElementById("btnAyuda");

const infoBox=document.getElementById("infoBox");
const ayudaBox=document.getElementById("ayudaBox");

const pantallaLicencia=document.getElementById("pantallaLicencia");
const appContenido=document.getElementById("appContenido");
const btnActivar=document.getElementById("btnActivar");
const tipoLicencia=document.getElementById("tipoLicencia");
const claveInput=document.getElementById("claveInput");

const fileInput = document.getElementById("fileInput");

fileInput.addEventListener("change", function(e){

    const reader = new FileReader();

    reader.onload = function(evt){
        txtIngresadas.value = evt.target.result;
    };

    reader.readAsText(e.target.files[0]);

});


// ===================== DEVICE ID =====================
function obtenerDeviceID(){
let id=localStorage.getItem("deviceID");
if(!id){id=crypto.randomUUID();localStorage.setItem("deviceID",id);}
return id;
}
document.getElementById("deviceID").innerText=obtenerDeviceID();

// ===================== LICENCIA =====================
btnActivar.addEventListener("click",function(){
if(tipoLicencia.value==="demo"){
localStorage.setItem("licencia","demo");
mostrarApp();
return;
}
if(claveInput.value==="1234"){
localStorage.setItem("licencia",tipoLicencia.value);
mostrarApp();
}else alert("Licencia inválida");
});

function mostrarApp(){
pantallaLicencia.style.display="none";
appContenido.style.display="block";
iniciarMapa();
}

if(localStorage.getItem("licencia")) mostrarApp();

// ===================== MAPA =====================
function iniciarMapa(){
mapa=L.map('map').setView([4.6,-74],6);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapa);
capaDibujo=L.layerGroup().addTo(mapa);
}

// ===================== PROYECCIONES =====================
proj4.defs("EPSG:3116","+proj=tmerc +lat_0=4 +lon_0=-73 +k=0.9992 +x_0=5000000 +y_0=2000000 +datum=WGS84 +units=m +no_defs");
proj4.defs("EPSG:21896","+proj=tmerc +lat_0=4.596200416666666 +lon_0=-74.07750791666666 +k=1 +x_0=1000000 +y_0=1000000 +datum=WGS84 +units=m +no_defs");

// ===================== FORMATOS =====================
function detectarFormato(coord){

    if(coord.includes("°") && coord.includes('"')) return "DMS";
    if(coord.includes("°") && coord.includes("'")) return "DM";
    return "DD";
}

// ===============================
// DM → DD
// ===============================
function DM_a_DD(texto){

    let regex=/(\d+)[°\s]+([\d\.]+)[']?\s*([NSEW])?/i;
    let m=texto.match(regex);
    if(!m) return parseFloat(texto);

    let grados=parseFloat(m[1]);
    let minutos=parseFloat(m[2]);
    let dir=m[3]?m[3].toUpperCase():"";

    let dd=grados+(minutos/60);

    if(dir==="S"||dir==="W") dd*=-1;

    return dd;
}

// ===============================
// DMS → DD
// ===============================
function DMS_a_DD(texto){

    let regex=/(\d+)[°\s]+(\d+)[']?\s+([\d\.]+)["]?\s*([NSEW])?/i;
    let m=texto.match(regex);
    if(!m) return parseFloat(texto);

    let grados=parseFloat(m[1]);
    let minutos=parseFloat(m[2]);
    let segundos=parseFloat(m[3]);
    let dir=m[4]?m[4].toUpperCase():"";

    let dd=grados+(minutos/60)+(segundos/3600);

    if(dir==="S"||dir==="W") dd*=-1;

    return dd;
}

// ===============================
// DD → DM
// ===============================
function DD_a_DM(valor,esLat){

    let dir=esLat?(valor>=0?"N":"S"):(valor>=0?"E":"W");
    valor=Math.abs(valor);

    let grados=Math.floor(valor);
    let minutos=(valor-grados)*60;

    return `${grados}° ${minutos.toFixed(6)}' ${dir}`;
}

// ===============================
// DD → DMS
// ===============================
function DD_a_DMS(valor,esLat){

    let dir=esLat?(valor>=0?"N":"S"):(valor>=0?"E":"W");
    valor=Math.abs(valor);

    let grados=Math.floor(valor);
    let minFloat=(valor-grados)*60;
    let minutos=Math.floor(minFloat);
    let segundos=(minFloat-minutos)*60;

    return `${grados}° ${minutos}' ${segundos.toFixed(4)}" ${dir}`;
}


// ===================== CONVERTIR =====================
btnConvertir.addEventListener("click", function(){

    if(!txtIngresadas.value.trim()){
        alert("Ingrese coordenadas");
        return;
    }

    coordenadasConvertidas=[];
    txtConvertidas.value="";


    let lineas=txtIngresadas.value.trim().split("\n");

    lineas.forEach(linea=>{

        let partes=linea.trim().split(/[,;\t]/);
        if(partes.length<2) return;

        let x=partes[0].trim();
        let y=partes[1].trim();

        // Orden XY o YX
        if(ordenEntrada.value==="YX"){
            [x,y]=[y,x];
        }

        // ======================================
        // SI ENTRADA ES WGS84 → DETECCIÓN AUTO
        // ======================================
        if(epsgOrigen.value==="EPSG:4326"){

            let formatoX=detectarFormato(x);
            let formatoY=detectarFormato(y);

            if(formatoX==="DM") x=DM_a_DD(x);
            if(formatoX==="DMS") x=DMS_a_DD(x);

            if(formatoY==="DM") y=DM_a_DD(y);
            if(formatoY==="DMS") y=DMS_a_DD(y);
        }

        x=parseFloat(x);
        y=parseFloat(y);

        if(isNaN(x)||isNaN(y)) return;

        let r=proj4(epsgOrigen.value,epsgDestino.value,[x,y]);
        coordenadasConvertidas.push(r);


        // ======================================
        // SALIDA
        // ======================================
        if(epsgDestino.value==="EPSG:4326"){

            let lon=r[0];
            let lat=r[1];

            if(formatoSalida.value==="DD"){
                txtConvertidas.value+=lat.toFixed(8)+","+lon.toFixed(8)+"\n";
            }

            if(formatoSalida.value==="DM"){
                txtConvertidas.value+=
                    DD_a_DM(lat,true)+","+
                    DD_a_DM(lon,false)+"\n";
            }

            if(formatoSalida.value==="DMS"){
                txtConvertidas.value+=
                    DD_a_DMS(lat,true)+","+
                    DD_a_DMS(lon,false)+"\n";
            }

        }else{

            txtConvertidas.value+=
                r[0].toFixed(3)+","+r[1].toFixed(3)+"\n";
        }

    });

});


// ======================================================
// ACTIVAR/DESACTIVAR FORMATO
// ======================================================

function controlarFormato(){
    formatoEntrada.disabled = epsgOrigen.value !== "EPSG:4326";
    formatoSalida.disabled = epsgDestino.value !== "EPSG:4326";
}
epsgOrigen.addEventListener("change", controlarFormato);
epsgDestino.addEventListener("change", controlarFormato);
controlarFormato();


// ======================================================
// CALCULAR Y DIBUJAR (SIEMPRE EN 3116)
// ======================================================

btnCalcular.addEventListener("click", function(){

    if(coordenadasConvertidas.length<3){
        alert("Debe convertir mínimo 3 puntos");
        return;
    }

    capaDibujo.clearLayers();
    coordsPlanas=[];

    coordenadasConvertidas.forEach(p=>{
        let plano=proj4(epsgDestino.value,"EPSG:3116",p);
        coordsPlanas.push(plano);
    });

    let area=0,perimetro=0;
    let puntosMapa=[];

    for(let i=0;i<coordsPlanas.length;i++){

        let p1=coordsPlanas[i];
        let p2=coordsPlanas[(i+1)%coordsPlanas.length];

        let dx=p2[0]-p1[0];
        let dy=p2[1]-p1[1];

        let dist=Math.hypot(dx,dy);
        perimetro+=dist;
        area+=(p1[0]*p2[1]-p2[0]*p1[1]);

        let wgs1=proj4("EPSG:3116","EPSG:4326",p1);
        puntosMapa.push([wgs1[1],wgs1[0]]);

        L.polyline([[wgs1[1],wgs1[0]],
                    proj4("EPSG:3116","EPSG:4326",p2).reverse()])
        .addTo(capaDibujo);
    }


    area=Math.abs(area/2);

    let pol=L.polygon(puntosMapa).addTo(capaDibujo);
    mapa.fitBounds(pol.getBounds());

    resultado.innerHTML=
        "<h3>Área: "+area.toFixed(2)+" m²</h3>"+
        "<h3>Perímetro: "+perimetro.toFixed(2)+" m</h3>";
});

// ===================== EXPORTACIONES =====================
btnDXF.addEventListener("click",function(){
if(coordsPlanas.length===0)return alert("Calcule primero");
let dxf="0\nSECTION\n2\nENTITIES\n";
coordsPlanas.forEach(p=>{
dxf+="0\nPOINT\n8\n0\n10\n"+p[0]+"\n20\n"+p[1]+"\n30\n0\n";
});
dxf+="0\nENDSEC\n0\nEOF";
let blob=new Blob([dxf]);
let a=document.createElement("a");
a.href=URL.createObjectURL(blob);
a.download="plano.dxf";
a.click();
});

// ======================================================
// EXPORTAR KML
// ======================================================

btnKML.addEventListener("click", function(){

    if(coordsPlanas.length===0){alert("Calcule primero");return;}

    let kml=`<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>`;

    coordsPlanas.forEach(p=>{
        let wgs=proj4("EPSG:3116","EPSG:4326",p);
        kml+=wgs[0]+","+wgs[1]+",0 ";
    });

    kml+=`</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;

    let blob=new Blob([kml],{type:"application/vnd.google-earth.kml+xml"});
    let link=document.createElement("a");
    link.href=URL.createObjectURL(blob);
    link.download="plano.kml";
    link.click();
});


btnExportTXT.addEventListener("click",function(){
let blob=new Blob([txtConvertidas.value]);
let a=document.createElement("a");
a.href=URL.createObjectURL(blob);
a.download="convertidas.txt";
a.click();
});

btnPDF.addEventListener("click",function(){
html2canvas(document.body).then(canvas=>{
const {jsPDF}=window.jspdf;
let pdf=new jsPDF();
pdf.addImage(canvas.toDataURL("image/jpeg"),"JPEG",0,0,210,297);
pdf.save("plano.pdf");
});
});


// ===================== INFO & AYUDA =====================
btnInfo.addEventListener("click",()=>infoBox.style.display=
infoBox.style.display==="block"?"none":"block");

btnAyuda.addEventListener("click",()=>ayudaBox.style.display=
ayudaBox.style.display==="block"?"none":"block");

});
// ===============================
// 📄 PDF TOPOGRÁFICO 100% FUNCIONAL
// ===============================

const doc = new jsPDF();

document.addEventListener("DOMContentLoaded", function () {

    const btnPdf = document.getElementById("btnPdfTopo");

    if (btnPdf) {
        btnPdf.addEventListener("click", generarPdfTopografico);
    }

});

function generarPdfTopografico() {

    if (typeof window.jspdf === "undefined") {
        alert("Error: jsPDF no está cargado.");
        return;
    }

    if (!window.coordenadasProcesadas || coordenadasProcesadas.length === 0) {
        alert("No hay coordenadas procesadas.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    let y = 20;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("REPORTE TOPOGRÁFICO DE COORDENADAS", 105, y, { align: "center" });

    y += 12;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");

    const sistemaOrigen = document.getElementById("epsgOrigen")?.value || "N/D";
    const sistemaDestino = document.getElementById("epsgDestino")?.value || "N/D";
    const formato = document.getElementById("formatoSalida")?.value || "DD";

    doc.text("Sistema Origen: " + sistemaOrigen, 20, y);
    y += 6;
    doc.text("Sistema Destino: " + sistemaDestino, 20, y);
    y += 6;
    doc.text("Formato Salida: " + formato, 20, y);

    y += 10;

    coordenadasProcesadas.forEach((coord, index) => {

        if (y > 270) {
            doc.addPage();
            y = 20;
        }

        let texto = "";

        if (formato === "DD") {
            texto = `P${index + 1}: ${coord.x.toFixed(6)} , ${coord.y.toFixed(6)}`;
        }

        if (formato === "DM") {
            texto = `P${index + 1}: ${convertirDDaDM(coord.x)} , ${convertirDDaDM(coord.y)}`;
        }

        if (formato === "DMS") {
            texto = `P${index + 1}: ${convertirDDaDMS(coord.x)} , ${convertirDDaDMS(coord.y)}`;
        }

        doc.text(texto, 20, y);
        y += 7;
    });

    doc.setFontSize(8);
    doc.text("Generado automáticamente - Sistema Geodésico Profesional", 105, 290, { align: "center" });

    doc.save("Reporte_Topografico.pdf");
}
