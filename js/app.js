/**
 * Nutri "MV" - Sistema Clínico
 * Archivo único de aplicación (sin módulos ES6) para compatibilidad total offline (file://).
 */

// --- Estado de la Aplicación en Memoria ---
let currentUser = "Miguel";
let patients = [];
let consultations = [];

// --- Inicialización y Carga de Datos (con Try-Catch para evitar fallos de seguridad) ---
try {
  const localPatients = localStorage.getItem('nutri_mv_patients');
  if (localPatients) {
    patients = JSON.parse(localPatients);
  }
} catch (e) {
  console.warn("Storage bloqueado. Ejecutando únicamente en memoria temporal.");
}

try {
  const localConsultations = localStorage.getItem('nutri_mv_consultations');
  if (localConsultations) {
    consultations = JSON.parse(localConsultations);
  }
} catch (e) {
  // Ignorar fallos de almacenamiento
}

// Asegurar tipos numéricos al iniciar
patients = patients.map(p => ({
  ...p,
  age: parseInt(p.age, 10) || 0,
  weight: parseFloat(p.weight) || 0,
  height: parseFloat(p.height) || 0,
  imc: parseFloat(p.imc) || 0
}));

// --- Funciones de Persistencia Segura ---
function savePatientsToStorage() {
  try {
    localStorage.setItem('nutri_mv_patients', JSON.stringify(patients));
  } catch (e) {
    console.warn("No se pudo guardar pacientes en localStorage:", e);
  }
}

function saveConsultationsToStorage() {
  try {
    localStorage.setItem('nutri_mv_consultations', JSON.stringify(consultations));
  } catch (e) {
    console.warn("No se pudo guardar consultas en localStorage:", e);
  }
}

// --- Lógica de Negocio: IMC e Integridad ---

function calculateIMC(weight, height) {
  if (!weight || !height || height <= 0) return 0;
  const imc = weight / (height * height);
  return Math.round(imc * 100) / 100;
}

function getIMCDiagnosis(imc) {
  if (imc <= 0) return { text: 'Sin datos', class: 'imc-none' };
  if (imc < 18.5) return { text: 'Bajo peso', class: 'imc-low' };
  if (imc >= 18.5 && imc < 25) return { text: 'Normal', class: 'imc-normal' };
  if (imc >= 25 && imc < 30) return { text: 'Sobrepeso', class: 'imc-overweight' };
  return { text: 'Obesidad', class: 'imc-obesity' };
}

function generateUniqueId() {
  return 'id_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

// --- Orquestación de la Interfaz de Usuario (DOM) ---

document.addEventListener('DOMContentLoaded', () => {
  // 1. Configurar barra superior y bienvenida
  initDoctorInfo();
  initCurrentDate();

  // 2. Renderizar estados iniciales
  renderPatientsList();
  populatePatientsSelect();
  renderConsultationsHistory();
  updateDashboardStats();
  setDefaultDateTime();

  // 3. Registrar escuchadores de eventos
  setupEventListeners();
});

function initDoctorInfo() {
  const avatarEl = document.getElementById('doctor-avatar');
  if (avatarEl) avatarEl.textContent = "M";

  const nameEl = document.getElementById('doctor-name');
  if (nameEl) nameEl.textContent = currentUser;

  const welcomeEl = document.getElementById('welcome-text');
  if (welcomeEl) welcomeEl.textContent = `¡Bienvenido, Dr. ${currentUser}!`;
}

function initCurrentDate() {
  const dateTextEl = document.getElementById('current-date-text');
  if (dateTextEl) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const todayStr = new Date().toLocaleDateString('es-MX', options);
    dateTextEl.textContent = todayStr.charAt(0).toUpperCase() + todayStr.slice(1);
  }
}

function setDefaultDateTime() {
  const dateInput = document.getElementById('c-date');
  const timeInput = document.getElementById('c-time');
  
  if (dateInput && !dateInput.value) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    dateInput.value = `${year}-${month}-${day}`;
  }
  
  if (timeInput && !timeInput.value) {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = `${hours}:${minutes}`;
  }
}

// --- Controladores de Eventos del Formulario y Lista ---

function setupEventListeners() {
  // 1. Botón de Limpiar Datos del Sistema
  const btnReset = document.getElementById('btn-reset-system');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (confirm('¿Estás seguro de limpiar todos los datos temporalmente?\nSe vaciarán pacientes, consultas e historial clínico.')) {
        patients = [];
        consultations = [];
        savePatientsToStorage();
        saveConsultationsToStorage();
        
        // Recargar interfaces
        renderPatientsList();
        populatePatientsSelect();
        renderConsultationsHistory();
        updateDashboardStats();
      }
    });
  }

  // 2. Cálculo dinámico de IMC en tiempo real
  const weightInput = document.getElementById('p-weight');
  const heightInput = document.getElementById('p-height');
  
  if (weightInput && heightInput) {
    const updateIMCPreview = () => {
      const w = parseFloat(weightInput.value);
      const h = parseFloat(heightInput.value);
      const previewBox = document.getElementById('imc-preview-box');
      const previewVal = document.getElementById('imc-preview-value');
      const previewBadge = document.getElementById('imc-preview-badge');

      if (!isNaN(w) && !isNaN(h) && h > 0 && w > 0) {
        const imc = calculateIMC(w, h);
        const diagnosis = getIMCDiagnosis(imc);

        previewVal.textContent = imc.toFixed(2);
        previewBadge.textContent = diagnosis.text;
        
        previewBadge.className = 'imc-badge';
        previewBadge.classList.add(diagnosis.class);

        previewBox.style.display = 'flex';
      } else {
        previewBox.style.display = 'none';
      }
    };

    weightInput.addEventListener('input', updateIMCPreview);
    heightInput.addEventListener('input', updateIMCPreview);
  }

  // 3. Enviar Registro de Paciente
  const patientForm = document.getElementById('patient-form');
  if (patientForm) {
    patientForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const name = document.getElementById('p-name').value.trim();
      const age = parseInt(document.getElementById('p-age').value, 10);
      const weight = parseFloat(document.getElementById('p-weight').value);
      const height = parseFloat(document.getElementById('p-height').value);

      if (!name || isNaN(age) || isNaN(weight) || isNaN(height) || height <= 0) {
        alert('Por favor, completa todos los campos con valores correctos.');
        return;
      }

      const imc = calculateIMC(weight, height);
      const diagnosis = getIMCDiagnosis(imc);

      const newPatient = {
        id: generateUniqueId(),
        name,
        age,
        weight,
        height,
        imc,
        diagnose: diagnosis.text,
        diagnoseClass: diagnosis.class,
        createdAt: new Date().toISOString()
      };

      patients.push(newPatient);
      savePatientsToStorage();

      // Limpiar formulario
      patientForm.reset();
      document.getElementById('imc-preview-box').style.display = 'none';

      // Actualizar UI
      renderPatientsList();
      populatePatientsSelect();
      updateDashboardStats();
    });
  }

  // 4. Enviar Registro de Consulta (Crear o Editar)
  const consultationForm = document.getElementById('consultation-form');
  if (consultationForm) {
    consultationForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const id = document.getElementById('c-id').value;
      const patientId = document.getElementById('c-patient-id').value;
      const date = document.getElementById('c-date').value;
      const time = document.getElementById('c-time').value;
      const evolution = document.getElementById('c-evolution').value.trim();
      const dietPlan = document.getElementById('c-dietplan').value.trim();

      if (!patientId || !date || !time || !evolution || !dietPlan) {
        alert('Por favor, selecciona un paciente y llena todos los campos de la consulta.');
        return;
      }

      if (id) {
        // Modo Edición
        const idx = consultations.findIndex(c => c.id === id);
        if (idx !== -1) {
          consultations[idx] = {
            ...consultations[idx],
            patientId,
            date,
            time,
            evolution,
            dietPlan,
            updatedAt: new Date().toISOString()
          };
        }
        exitEditMode();
      } else {
        // Modo Registro Nuevo
        const newConsultation = {
          id: generateUniqueId(),
          patientId,
          date,
          time,
          evolution,
          dietPlan,
          createdAt: new Date().toISOString()
        };
        consultations.push(newConsultation);
      }

      saveConsultationsToStorage();

      // Limpiar formulario y reestablecer fecha/hora por defecto
      consultationForm.reset();
      setDefaultDateTime();

      // Actualizar UI
      renderConsultationsHistory();
      updateDashboardStats();
    });
  }

  // 5. Cancelar Edición
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', () => {
      exitEditMode();
      consultationForm.reset();
      setDefaultDateTime();
    });
  }

  // 6. Delegación de clics en la lista de pacientes (Eliminar)
  const patientsList = document.getElementById('patients-list');
  if (patientsList) {
    patientsList.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-icon-delete');
      if (!btn) return;

      const id = btn.dataset.id;
      const patient = patients.find(p => p.id === id);
      if (!patient) return;

      if (confirm(`¿Estás seguro de eliminar a "${patient.name}"?\nSe borrarán todas sus consultas del historial.`)) {
        // Eliminar del array
        patients = patients.filter(p => p.id !== id);
        consultations = consultations.filter(c => c.patientId !== id);

        savePatientsToStorage();
        saveConsultationsToStorage();

        // Actualizar UI
        renderPatientsList();
        populatePatientsSelect();
        renderConsultationsHistory();
        updateDashboardStats();

        // Si el paciente eliminado estaba seleccionado en el select de la consulta
        const selectEl = document.getElementById('c-patient-id');
        if (selectEl && selectEl.value === id) {
          selectEl.value = "";
        }
      }
    });
  }

  // 7. Delegación de clics en historial de consultas (Editar / Eliminar)
  const historyList = document.getElementById('consultations-history-list');
  if (historyList) {
    historyList.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;

      const id = btn.dataset.id;
      if (!id) return;

      if (btn.classList.contains('btn-action-edit')) {
        enterEditMode(id);
      } else if (btn.classList.contains('btn-action-delete')) {
        if (confirm('¿Deseas eliminar esta consulta médica del historial?')) {
          consultations = consultations.filter(c => c.id !== id);
          saveConsultationsToStorage();

          renderConsultationsHistory();
          updateDashboardStats();

          // Si era la que estábamos editando
          const currentEditId = document.getElementById('c-id').value;
          if (currentEditId === id) {
            exitEditMode();
            consultationForm.reset();
            setDefaultDateTime();
          }
        }
      }
    });
  }
}

// --- Modos de Edición del Formulario de Consultas ---

function enterEditMode(id) {
  const consultation = consultations.find(c => c.id === id);
  if (!consultation) return;

  // Llenar formulario
  document.getElementById('c-id').value = consultation.id;
  document.getElementById('c-patient-id').value = consultation.patientId;
  document.getElementById('c-date').value = consultation.date;
  document.getElementById('c-time').value = consultation.time;
  document.getElementById('c-evolution').value = consultation.evolution;
  document.getElementById('c-dietplan').value = consultation.dietPlan;

  // Actualizar textos e interfaz
  document.getElementById('consultation-card-title').querySelector('span:nth-child(2)').textContent = 'Editar Consulta Médica';
  
  const submitBtn = document.getElementById('btn-consultation-submit');
  submitBtn.querySelector('span:nth-child(1)').textContent = 'Guardar Cambios';
  submitBtn.querySelector('span:nth-child(2)').textContent = 'check';

  document.getElementById('btn-cancel-edit').style.display = 'inline-flex';
  
  // Resaltado visual en el formulario
  const cardForm = document.getElementById('consultation-form-card');
  cardForm.classList.add('editing-highlight');

  // Resaltado visual en la tarjeta del feed
  document.querySelectorAll('.consultation-card').forEach(card => card.classList.remove('editing-highlight'));
  const activeCard = document.getElementById(`card-${id}`);
  if (activeCard) {
    activeCard.classList.add('editing-highlight');
  }

  // Scroll suave al formulario
  cardForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function exitEditMode() {
  document.getElementById('c-id').value = "";
  document.getElementById('consultation-card-title').querySelector('span:nth-child(2)').textContent = 'Registrar Consulta Médica';
  
  const submitBtn = document.getElementById('btn-consultation-submit');
  submitBtn.querySelector('span:nth-child(1)').textContent = 'Registrar Consulta';
  submitBtn.querySelector('span:nth-child(2)').textContent = 'save';

  document.getElementById('btn-cancel-edit').style.display = 'none';

  // Quitar clases de resaltado
  document.getElementById('consultation-form-card').classList.remove('editing-highlight');
  document.querySelectorAll('.consultation-card').forEach(card => card.classList.remove('editing-highlight'));
}

// --- Renderizadores Dinámicos del DOM ---

function renderPatientsList() {
  const container = document.getElementById('patients-list');
  if (!container) return;

  if (patients.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-outlined">group</span>
        <p>No hay pacientes registrados aún.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = patients.map(p => {
    const diagnosis = getIMCDiagnosis(p.imc);
    return `
      <div class="patient-list-item" id="patient-${p.id}">
        <div class="patient-info-brief">
          <h4>${escapeHTML(p.name)}</h4>
          <p>${p.age} años | H: ${p.height.toFixed(2)}m | W: ${p.weight.toFixed(1)}kg</p>
        </div>
        <div class="patient-meta-brief">
          <span class="imc-badge ${diagnosis.class}">IMC: ${p.imc.toFixed(1)}</span>
          <button class="btn-icon-delete" data-id="${p.id}" title="Eliminar Paciente">
            <span class="material-symbols-outlined">delete</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function populatePatientsSelect() {
  const select = document.getElementById('c-patient-id');
  if (!select) return;

  const currentValue = select.value;
  select.innerHTML = '<option value="" disabled selected>-- Elige un paciente --</option>';

  patients.forEach(p => {
    const option = document.createElement('option');
    option.value = p.id;
    option.textContent = `${p.name} (${p.age} años)`;
    select.appendChild(option);
  });

  if (patients.some(p => p.id === currentValue)) {
    select.value = currentValue;
  }
}

function renderConsultationsHistory() {
  const container = document.getElementById('consultations-history-list');
  if (!container) return;

  if (consultations.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="material-symbols-outlined">clinical_notes</span>
        <p>No se han registrado consultas clínicas aún.</p>
      </div>
    `;
    return;
  }

  // Ordenar cronológicamente descendente (más recientes primero)
  const sorted = [...consultations].sort((a, b) => {
    const keyA = `${a.date}T${a.time}`;
    const keyB = `${b.date}T${b.time}`;
    if (keyA < keyB) return 1;
    if (keyA > keyB) return -1;
    return 0;
  });

  container.innerHTML = sorted.map(c => {
    const patient = patients.find(p => p.id === c.patientId);
    const patientName = patient ? patient.name : '⚠️ Paciente no encontrado';
    
    const [year, month, day] = c.date.split('-');
    const formattedDate = `${day}/${month}/${year}`;

    return `
      <div class="consultation-card" id="card-${c.id}">
        <div class="consultation-header">
          <div class="consultation-patient-info">
            <h3>${escapeHTML(patientName)}</h3>
            <div class="consultation-time">
              <span class="material-symbols-outlined">event</span>
              <span>${formattedDate} a las ${c.time} hs</span>
            </div>
          </div>
          <div class="consultation-actions">
            <button class="btn-action btn-action-edit" data-id="${c.id}" title="Editar Consulta">
              <span class="material-symbols-outlined">edit</span>
              <span>Editar</span>
            </button>
            <button class="btn-action btn-action-delete" data-id="${c.id}" title="Eliminar Consulta">
              <span class="material-symbols-outlined">delete</span>
            </button>
          </div>
        </div>
        
        <div class="consultation-body">
          <div>
            <h4 class="consultation-sec-title">Evolución Clínica</h4>
            <p class="consultation-sec-text">${escapeHTML(c.evolution)}</p>
          </div>
          <div>
            <h4 class="consultation-sec-title">Plan de Alimentación</h4>
            <p class="consultation-sec-text">${escapeHTML(c.dietPlan)}</p>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function updateDashboardStats() {
  // Total Pacientes
  const patientsCountEl = document.getElementById('stat-patients-count');
  if (patientsCountEl) patientsCountEl.textContent = patients.length;

  // Total Consultas
  const consultationsCountEl = document.getElementById('stat-consultations-count');
  if (consultationsCountEl) consultationsCountEl.textContent = consultations.length;

  // Promedio de IMC
  const avgImcEl = document.getElementById('stat-avg-imc');
  if (avgImcEl) {
    if (patients.length === 0) {
      avgImcEl.textContent = '0.0';
    } else {
      const sumImc = patients.reduce((acc, p) => acc + p.imc, 0);
      const avg = sumImc / patients.length;
      avgImcEl.textContent = avg.toFixed(1);
    }
  }
}

function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
