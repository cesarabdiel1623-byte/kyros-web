# 🔧 Solución: AI Agent no genera JSON para fechas

## ❌ PROBLEMA
El AI Agent está generando solo la fecha (`2026-02-08 16:00`) en lugar del JSON correcto:
```json
{"action": "save_date", "date": "2026-02-08 16:00"}
```

## ✅ SOLUCIÓN DEFINITIVA

Agregar un **nodo JavaScript** que normalice AUTOMÁTICAMENTE la salida del AI Agent.

---

## 📝 PASOS A SEGUIR:

### 1️⃣ Crear Nodo "Normalize AI Response"

1. En tu workflow, haz clic derecho entre **"AI Agent"** y **"Detector Respuesta"**
2. Agrega un nuevo nodo: **Code** (búscalo como "Code")
3. Nómbralo: `Normalize AI Response`
4. En el campo de código, pega esto:

```javascript
// Obtenemos la salida del AI Agent
let output = $json.output;

// CASO 1: Si detectamos un formato de fecha YYYY-MM-DD HH:MM
const datePattern = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/;
if (datePattern.test(output.trim())) {
  // Convertimos a JSON correcto
  output = JSON.stringify({
    action: "save_date",
    date: output.trim()
  });
}

// CASO 2: Si detectamos "Nombre Apellido 9991234567" (10 dígitos)
const clientPattern = /^(.+?)\s+(\d{10})$/;
const clientMatch = output.match(clientPattern);
if (clientMatch) {
  output = JSON.stringify({
    action: "save_client",
    name: clientMatch[1].trim(),
    phone: clientMatch[2]
  });
}

// CASO 3: Si detectamos un texto simple (después de pedir notas)
// Solo si NO es JSON y NO es fecha/cliente
try {
  JSON.parse(output);
  // Ya es JSON válido, no hacer nada
} catch (e) {
  // No es JSON, verificar si es una nota
  if (!datePattern.test(output.trim()) && !clientMatch && output.length > 0) {
    // Si contiene texto normal, asumir que es una nota
    const notePattern = /^[^{].*[^}]$/;
    if (notePattern.test(output.trim())) {
      output = JSON.stringify({
        action: "save_notes",
        notes: output.trim()
      });
    }
  }
}

// Retornamos el output normalizado
return {
  json: {
    output: output
  }
};
```

---

### 2️⃣ Reconectar los Nodos

1. **Desconecta** el cable entre `AI Agent` → `Detector Respuesta`
2. **Conecta**: 
   - `AI Agent` → `Normalize AI Response`
   - `Normalize AI Response` → `Detector Respuesta`

---

### 3️⃣ Verificar

1. Guarda el workflow
2. Prueba enviando: `"para el 8 de febrero a las 4 pm"`
3. Ve a **Executions** y verifica:
   - **AI Agent Output**: `2026-02-08 16:00` (crudo)
   - **Normalize AI Response Output**: `{"action":"save_date","date":"2026-02-08 16:00"}` ✅
   - **Detector Respuesta**: Debe detectar `save_date` correctamente

---

## 🎯 RESULTADO ESPERADO

Ahora el flujo será:

```
Usuario: "para el 8 de febrero a las 4pm"
    ↓
AI Agent: "2026-02-08 16:00" (cualquier formato)
    ↓
Normalize AI Response: {"action":"save_date","date":"2026-02-08 16:00"} ✅
    ↓
Detector Respuesta: Detecta "save_date" ✅
    ↓
Save Date: Guarda en base de datos ✅
    ↓
Execute SQL: Busca empleados disponibles ✅
```

---

## 💡 VENTAJAS DE ESTA SOLUCIÓN

- ✅ **No depende del AI** - El JavaScript normaliza cualquier formato
- ✅ **Funciona con fechas**, **nombres/teléfonos** y **notas**
- ✅ **Más confiable** que esperar que Gemini obedezca instrucciones
- ✅ **Fácil de depurar** - Puedes ver exactamente qué genera cada nodo

---

¡Prueba esto y me avisas si funciona! 🚀
