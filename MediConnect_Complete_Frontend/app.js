// =====================================
// MEDICONNECT - MAIN JAVASCRIPT
// =====================================

let doctors = [];
let medicines = [];

const $ = selector => document.querySelector(selector);

const read = key => {
    try {
        return JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
        return [];
    }
};

const write = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
};

const API = "https://mediconnect-tsjs.onrender.com/api";
function getCurrentUser() {
    try {
        return JSON.parse(
            sessionStorage.getItem("mc_current_user") || "null"
        );
    } catch {
        return null;
    }
}

// =====================================
// LOGIN HEADER AND PROFILE
// =====================================


function updateHeader() {
    const user = getCurrentUser();
    const header = $(".header-actions");

    if (!header || !user) return;

    const isAdmin = user.role === "admin";

    header.innerHTML = `
        <span>Welcome, ${isAdmin ? "Admin" : "Patient"} ${user.name || ""}</span>

        <a class="btn btn-outline" href="profile.html">Profile</a>

        <a class="btn btn-outline"
           href="${isAdmin ? "admin.html" : "dashboard.html"}">
           ${isAdmin ? "Admin Dashboard" : "Dashboard"}
        </a>

        <button class="btn btn-primary" id="logoutBtn">Logout</button>
    `;

    $("#logoutBtn")?.addEventListener("click", logout);
}


async function logout() {
    try {
        await fetch(`${API}/logout`, {
            method: "POST",
            credentials: "include"
        });
    } catch (error) {
        console.error(error);
    }

    sessionStorage.removeItem("mc_current_user");
    window.location.href = "index.html";
}

// =====================================
// PROFILE PAGE
// =====================================

function loadProfile() {
    const user = getCurrentUser();

    if (!$("#profileName")) return;

    if (!user) {
        $("#profileMessage").textContent =
            "Please login to view your profile.";
        return;
    }

    $("#profileName").value = user.name || "";
    $("#profileEmail").value = user.email || "";
    $("#profilePhone").value = user.phone || "Not available";
}

$("#profileLogout")?.addEventListener("click", logout);

// =====================================
// AUTO-FILL PATIENT DETAILS
// =====================================

function fillPatientDetails() {
    const user = getCurrentUser();

    if (!user) return;

    if ($("#patientName")) {
        $("#patientName").value = user.name || "";
    }

    if ($("#patientEmail")) {
        $("#patientEmail").value = user.email || "";
    }

    if ($("#patientPhone")) {
        $("#patientPhone").value = user.phone || "";
    }
}

// =====================================
// DOCTORS - FLASK DATABASE
// =====================================

async function loadDoctors() {
    const grid = $("#doctorGrid");

    if (grid) {
        grid.innerHTML = "<p>Loading doctors...</p>";
    }

    try {
        const response = await fetch(`${API}/doctors`);

        if (!response.ok) {
            throw new Error("Unable to load doctors");
        }

        doctors = await response.json();

        renderDoctors();
        populateAppointmentDoctors();

    } catch (error) {
        console.error(error);

        if (grid) {
            grid.innerHTML = "<p>Unable to load doctors.</p>";
        }

        if ($("#appointmentDoctor")) {
            $("#appointmentDoctor").innerHTML =
                '<option value="">Unable to load doctors</option>';
        }
    }
}

function renderDoctors() {
    const grid = $("#doctorGrid");

    if (!grid) return;

    const term = ($("#doctorSearch")?.value || "").toLowerCase();
    const specialty = ($("#specialtyFilter")?.value || "").toLowerCase();

    const filtered = doctors.filter(d =>
        (d.name + " " + (d.specialization || ""))
            .toLowerCase().includes(term) &&
        (!specialty ||
            (d.specialization || "").toLowerCase() === specialty)
    );

    grid.innerHTML = filtered.length
        ? filtered.map(d => `
            <article class="doctor-card">
                <div class="doctor-avatar">✚</div>
                <span class="tag">${d.specialization || "Specialist"}</span>
                <h3>${d.name}</h3>
                <p>${d.experience || 0} years experience</p>
                <p>Consultation fee: ₹${d.consultation_fee}</p>
                <a class="btn btn-primary"
                   href="appointments.html?doctor=${encodeURIComponent(d.name)}">
                   Book appointment →
                </a>
            </article>
        `).join("")
        : '<div class="empty-state">No doctors found.</div>';
}

function populateAppointmentDoctors() {
    const select = $("#appointmentDoctor");

    if (!select) return;

    const requested = new URLSearchParams(location.search).get("doctor");

    select.innerHTML = '<option value="">Select a doctor</option>';

    doctors.forEach(d => {
        select.add(new Option(
            `${d.name} — ${d.specialization}`,
            d.id
        ));
    });

    if (requested) {
        const found = doctors.find(d => d.name === requested);

        if (found) {
            select.value = String(found.id);
        }
    }
}

// =====================================
// MEDICINES - FLASK DATABASE
// =====================================

async function loadMedicines() {
    const grid = $("#medicineGrid");

    if (!grid) return;

    grid.innerHTML = "<p>Loading medicines...</p>";

    try {
        const response = await fetch(`${API}/medicines`);

        if (!response.ok) {
            throw new Error("Unable to load medicines");
        }

        medicines = await response.json();
        renderMedicines();

    } catch (error) {
        console.error(error);
        grid.innerHTML = "<p>Unable to load medicines.</p>";
    }
}

function renderMedicines() {
    const grid = $("#medicineGrid");

    if (!grid) return;

    const term = ($("#medicineSearch")?.value || "").toLowerCase();
    const category = ($("#medicineCategory")?.value || "").toLowerCase();

    const filtered = medicines.filter(m =>
        (m.name + " " + (m.category || ""))
            .toLowerCase().includes(term) &&
        (!category ||
            (m.category || "").toLowerCase() === category)
    );

    grid.innerHTML = filtered.length
        ? filtered.map(m => `
            <article class="medicine-card">
                <div class="medicine-symbol">💊</div>
                <span class="tag">${m.category || ""}</span>
                <h3>${m.name}</h3>
                <p>${m.stock > 0 ? "In stock" : "Out of stock"}</p>
                <div class="price">₹${m.price}</div>
                <button class="btn btn-primary add-cart"
                    data-id="${m.id}" ${m.stock <= 0 ? "disabled" : ""}>
                    Add to cart
                </button>
            </article>
        `).join("")
        : '<div class="empty-state">No medicines found.</div>';

    grid.querySelectorAll(".add-cart").forEach(button => {
    button.addEventListener("click", () => {
        const medicine = medicines.find(
            m => String(m.id) === button.dataset.id
        );

        if (!medicine) return;

        const cart = read("mc_cart");

        const existing = cart.find(
            item => item.id === medicine.id
        );

        if (existing) {
            existing.quantity = (Number(existing.quantity) || 1) + 1;
        } else {
            cart.push({
                id: medicine.id,
                name: medicine.name,
                price: Number(medicine.price),
                quantity: 1,
                requires_prescription: medicine.requires_prescription
            });
        }

        write("mc_cart", cart);
        updateCartCount();

        button.textContent = "Added ✓";
    });
});

}

// =====================================
// CART
// =====================================

function updateCartCount() {
    const el = $("#cartCount");

    if (el) {
        el.textContent = read("mc_cart").length;
    }
}

function renderCart() {
    const el = $("#cartItems");

    if (!el) return;

    const cart = read("mc_cart");

    if (!cart.length) {
        el.innerHTML = `
            <div class="empty-state">
                Your cart is empty.
                <a href="medicines.html">Browse medicines</a>
            </div>
        `;
        return;
    }

    el.innerHTML = cart.map((m, i) => {
        const quantity = Number(m.quantity) || 1;

        return `
            <div class="cart-item">
                <div>
                    <b>${m.name}</b>
                    <p>Price: ₹${m.price}</p>

                    <button class="decrease" data-index="${i}">−</button>
                    <span>${quantity}</span>
                    <button class="increase" data-index="${i}">+</button>

                    <p>Subtotal: ₹${Number(m.price) * quantity}</p>
                </div>

                <button class="btn btn-outline remove-item"
                    data-index="${i}">Remove</button>
            </div>
        `;
    }).join("") +
    `<h3>Total: ₹${cart.reduce((s, m) =>
        s + Number(m.price) * (Number(m.quantity) || 1), 0)}</h3>`;

    el.querySelectorAll(".increase").forEach(button => {
        button.addEventListener("click", () => {
            const cart = read("mc_cart");
            const i = Number(button.dataset.index);

            cart[i].quantity = (Number(cart[i].quantity) || 1) + 1;

            write("mc_cart", cart);
            renderCart();
            updateCartCount();
        });
    });

    el.querySelectorAll(".decrease").forEach(button => {
        button.addEventListener("click", () => {
            const cart = read("mc_cart");
            const i = Number(button.dataset.index);

            if ((Number(cart[i].quantity) || 1) > 1) {
                cart[i].quantity--;
            }

            write("mc_cart", cart);
            renderCart();
            updateCartCount();
        });
    });

    el.querySelectorAll(".remove-item").forEach(button => {
        button.addEventListener("click", () => {
            const cart = read("mc_cart");

            cart.splice(Number(button.dataset.index), 1);

            write("mc_cart", cart);
            renderCart();
            updateCartCount();
        });
    });
}
// =====================================
// APPOINTMENTS - DATABASE
// =====================================

async function renderAppointments() {
    const el = $("#appointmentList");

    if (!el) return;

    const user = getCurrentUser();

    if (!user) {
        el.innerHTML = `
            <p>Please login to view your appointments.</p>
        `;
        return;
    }

    el.innerHTML = "<p>Loading appointments...</p>";

    try {
        const response = await fetch(`${API}/appointments`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load appointments");
        }

        const appointments = await response.json();

        el.innerHTML = appointments.length
            ? appointments.map(a => `
                <div class="appointment-item">
                    <div>
                        <b>${a.doctor}</b>
                        <p>${a.date} · ${a.time}</p>
                        <p>${a.reason || ""}</p>
                    </div>
                    <span class="tag">${a.status}</span>
                </div>
            `).join("")
            : '<div class="empty-state">No appointments booked yet.</div>';

    } catch (error) {
        console.error(error);

        el.innerHTML =
            '<p>Unable to load appointments. Please try again.</p>';
    }
}

async function bookAppointment(event) {
    event.preventDefault();

    const user = getCurrentUser();

    if (!user) {
        alert("Please login before booking an appointment.");
        window.location.href = "login.html";
        return;
    }

    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    try {
        const response = await fetch(`${API}/appointments`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to book appointment.");
            return;
        }

        alert("Appointment request booked successfully!");

        form.reset();

        fillPatientDetails();

        await renderAppointments();

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
}

// =====================================
// SIGNUP
// =====================================



$("#signupForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    // Store form reference before async operations
    const form = event.currentTarget;

    const data = Object.fromEntries(
        new FormData(form)
    );

    const message = $("#authMessage");

    if (message) {
        message.textContent = "Creating account...";
    }

    try {
        const response = await fetch(`${API}/signup`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            if (message) {
                message.textContent = "Registration successful!";
            }

            form.reset();

        } else {
            if (message) {
                message.textContent =
                    result.error || "Signup failed.";
            }
        }

    } catch (error) {
        console.error("Signup error:", error);

        if (message) {
            message.textContent = "Cannot connect to backend.";
        }
    }
});



// =====================================
// LOGIN
// =====================================


$("#loginForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const data = Object.fromEntries(
        new FormData(event.currentTarget)
    );

    try {
        const response = await fetch(`${API}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            sessionStorage.setItem(
                "mc_current_user",
                JSON.stringify(result.user)
            );

            if (result.user.role === "admin") {
                window.location.href = "admin.html";
            } else {
                window.location.href = "dashboard.html";
            }

        } else {
            if ($("#authMessage")) {
                $("#authMessage").textContent =
                    result.error || "Invalid email or password.";
            }
        }

    } catch (error) {
        console.error(error);

        if ($("#authMessage")) {
            $("#authMessage").textContent =
                "Cannot connect to backend.";
        }
    }
});

// =====================================
// CONTACT FORM
// =====================================

$("#contactForm")?.addEventListener("submit", event => {
    event.preventDefault();

    if ($("#contactMessage")) {
        $("#contactMessage").textContent =
            "Thank you! Your demo message has been recorded.";
    }

    event.currentTarget.reset();
});

// =====================================
// PRESCRIPTION - FRONTEND DEMO
// =====================================

const fileInput = $("#prescriptionFile");
const filePreview = $("#filePreview");
const prescriptionStatus = $("#prescriptionStatus");

fileInput?.addEventListener("change", () => {
    const file = fileInput.files[0];

    if (!file) return;

    const allowed = [
        "application/pdf",
        "image/jpeg",
        "image/png"
    ];

    if (!allowed.includes(file.type)) {
        alert("Please select a PDF, JPG or PNG file.");
        fileInput.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("File size must be 5 MB or less.");
        fileInput.value = "";
        return;
    }

    if (filePreview) {
        filePreview.textContent = `Selected: ${file.name}`;
    }
});

$("#clearPrescription")?.addEventListener("click", () => {
    if (fileInput) fileInput.value = "";

    if (filePreview) {
        filePreview.textContent = "No file selected.";
    }

    if (prescriptionStatus) {
        prescriptionStatus.textContent = "";
    }
});



// =====================================
// CHECKOUT - DEMO
// =====================================


const checkoutForm = $("#checkoutForm");
const checkoutCart = read("mc_cart");

const subtotal = checkoutCart.reduce(
    (sum, item) =>
        sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
);

if ($("#checkoutItems")) {
    const list = $("#checkoutItems");

    if (!checkoutCart.length) {
        list.innerHTML = `
            <p class="form-note">
                Your cart is empty.
                <a href="medicines.html">Browse medicines</a>.
            </p>
        `;

        const button = checkoutForm?.querySelector('[type="submit"]');
        if (button) button.disabled = true;

    } else {
        list.innerHTML = checkoutCart.map(item => `
            <div class="summary-line">
                <span>
                    ${item.name} × ${Number(item.quantity || 1)}
                </span>
                <b>₹${(
                    Number(item.price) * Number(item.quantity || 1)
                ).toFixed(2)}</b>
            </div>
        `).join("");
    }

    if ($("#checkoutSubtotal")) {
        $("#checkoutSubtotal").textContent =
            `₹${subtotal.toFixed(2)}`;
    }

    if ($("#checkoutTotal")) {
        $("#checkoutTotal").textContent =
            `₹${subtotal.toFixed(2)}`;
    }
}

checkoutForm?.addEventListener("submit", async event => {
    event.preventDefault();

    if (!checkoutCart.length) {
        alert("Your cart is empty.");
        return;
    }

    const data = Object.fromEntries(
        new FormData(checkoutForm)
    );

    const orderData = {
        items: checkoutCart.map(item => ({
            id: item.id,
            quantity: Number(item.quantity || 1)
        })),
        recipient: data.recipient,
        phone: data.phone.replace(/\D/g, ""),
        address: data.address,
        landmark: data.landmark,
        city: data.city,
        pin: data.pin,
        payment: data.payment
    };

    try {
        const response = await fetch(`${API}/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(orderData)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to place order.");
            return;
        }

        const order = {
            id: result.order_id,
            date: new Date().toLocaleDateString("en-IN"),
            items: checkoutCart,
            total: result.total,
            recipient: data.recipient,
            phone: data.phone,
            address: data.address,
            city: data.city,
            pin: data.pin,
            payment: data.payment,
            status: result.order_status
        };

        sessionStorage.setItem(
            "mc_last_order",
            JSON.stringify(order)
        );

        write("mc_cart", []);
        window.location.href = "order-success.html";

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
});


// =====================================
// DASHBOARD - DATABASE ORDER HISTORY
// =====================================

async function loadOrderHistory() {
    const orderList = $("#orderList");
    if (!orderList) return;

    orderList.innerHTML = "<p>Loading orders...</p>";

    try {
        const response = await fetch(`${API}/orders`, {
            method: "GET",
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load orders");
        }

        const orders = await response.json();

        if (!orders.length) {
            orderList.innerHTML =
                '<div class="empty-state">No medicine orders yet.</div>';
            return;
        }

        orderList.innerHTML = orders.map(order => {
            const itemCount = order.items.reduce(
                (sum, item) => sum + Number(item.quantity || 1),
                0
            );

            const orderDate = order.date
                ? new Date(order.date).toLocaleDateString("en-IN")
                : "Date unavailable";

            const medicineNames = order.items.map(item =>
                `${item.name} × ${item.quantity}`
            ).join(", ");

            return `
                <div class="order-card">
                    <div>
                        <b>Order ${order.id}</b>
                        <p>
                            ${orderDate} · ${itemCount} item(s)
                            · ₹${Number(order.total).toFixed(2)}
                        </p>
                        <small>${medicineNames}</small>
                        <p>
                            ${order.city} – ${order.pin}
                        </p>
                        <small>Payment: ${order.payment}</small>
                    </div>
                    <span class="demo-status">${order.status}</span>
                </div>
            `;
        }).join("");

    } catch (error) {
        console.error(error);
        orderList.innerHTML =
            '<div class="empty-state">Unable to load orders. Please try again.</div>';
    }
}

loadOrderHistory();

// =====================================
// ORDER CONFIRMATION
// =====================================

const confirmation = $("#orderConfirmation");

if (confirmation) {
    let order = null;

    try {
        order = JSON.parse(
            sessionStorage.getItem("mc_last_order") || "null"
        );
    } catch {
        order = null;
    }

    if (order) {
        confirmation.innerHTML = `
            <p><b>Order ID:</b> ${order.id}</p>
            <p><b>Order total:</b> ₹${Number(order.total).toFixed(2)}</p>
            <p><b>Payment:</b> ${order.payment}</p>
            <p><b>Deliver to:</b>
                ${order.recipient}, ${order.address},
                ${order.city} – ${order.pin}
            </p>
            <span class="demo-status">Placed (demo)</span>
        `;
    } else {
        confirmation.textContent = "No recent demo order found.";
    }
}

// =====================================
// INITIALIZE ALL PAGE FEATURES
// =====================================

document.addEventListener("DOMContentLoaded", () => {

    document.querySelectorAll(".menu-toggle").forEach(button => {
        button.addEventListener("click", () => {
            button.closest(".site-header")?.classList.toggle("menu-open");
        });
    });

    $("#doctorSearch")?.addEventListener("input", renderDoctors);
    $("#specialtyFilter")?.addEventListener("change", renderDoctors);

    $("#medicineSearch")?.addEventListener("input", renderMedicines);
    $("#medicineCategory")?.addEventListener("change", renderMedicines);

    $("#appointmentForm")?.addEventListener(
        "submit",
        bookAppointment
    );

    loadDoctors();
    loadMedicines();

    updateCartCount();
    renderCart();
    renderAppointments();

    fillPatientDetails();
    loadProfile();
    updateHeader();

    const date = $("#appointmentDate");

    if (date) {
        date.min = new Date().toISOString().split("T")[0];
    }
});



async function loadAdminAppointments() {
    const container = $("#adminAppointments");

    if (!container) return;

    const user = getCurrentUser();

    if (!user || user.role !== "admin") {
        container.innerHTML = "<p>Admin access required.</p>";
        return;
    }

    container.innerHTML = "<p>Loading appointments...</p>";

    try {
        const response = await fetch(`${API}/appointments`, {
            credentials: "include"
        });

        const appointments = await response.json();

        if (!response.ok) {
            container.innerHTML = `<p>${appointments.error || "Unable to load appointments."}</p>`;
            return;
        }

        if (appointments.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>No appointments yet</h3>
                    <p>New patient bookings will appear here.</p>
                </div>`;
            return;
        }

        container.innerHTML = appointments.map(appointment => `
            <div class="admin-appointment-card">
                <div class="admin-appointment-top">
                    <div>
                        <h3>${appointment.patient || "Patient"}</h3>
                        <p>Appointment #${appointment.id}</p>
                    </div>
                    <span class="appointment-status status-${appointment.status.toLowerCase()}">
                        ${appointment.status}
                    </span>
                </div>

                <div class="admin-appointment-details">
                    <p><strong>Doctor</strong> ${appointment.doctor}</p>
                    <p><strong>Date</strong> ${appointment.date}</p>
                    <p><strong>Time</strong> ${appointment.time}</p>
                    <p><strong>Reason</strong> ${appointment.reason || "Not specified"}</p>
                </div>

                <div class="admin-appointment-actions">
                    <label>Update appointment status</label>
                    <select class="admin-status-select" data-id="${appointment.id}">
                        <option value="Pending" ${appointment.status === "Pending" ? "selected" : ""}>Pending</option>
                        <option value="Confirmed" ${appointment.status === "Confirmed" ? "selected" : ""}>Confirmed</option>
                        <option value="Completed" ${appointment.status === "Completed" ? "selected" : ""}>Completed</option>
                        <option value="Cancelled" ${appointment.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
                    </select>

                    <button class="btn btn-primary admin-update-status"
                        data-id="${appointment.id}">
                        Update Status
                    </button>
                </div>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.innerHTML = "<p>Cannot connect to backend.</p>";
    }
}



// Update appointment status
document.addEventListener("click", async event => {
    const button = event.target.closest(".admin-update-status");

    if (!button) return;

    const id = button.dataset.id;
    const select = document.querySelector(
        `.admin-status-select[data-id="${id}"]`
    );

    try {
        const response = await fetch(
            `${API}/appointments/${id}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    status: select.value
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to update status.");
            return;
        }

        alert("Appointment status updated successfully!");
        await loadAdminAppointments();

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
});

document.addEventListener("DOMContentLoaded", () => {
    loadAdminAppointments();
});
document.getElementById("prescriptionDemoForm")?.addEventListener("submit", async function(event) {
    event.preventDefault();

    const fileInput = document.getElementById("prescriptionFile");
    const status = document.getElementById("prescriptionStatus");

    if (!fileInput.files.length) {
        status.textContent = "Please choose a prescription file.";
        return;
    }

    const formData = new FormData();
    formData.append("prescription", fileInput.files[0]);

    try {
        const response = await fetch(`${API}/prescriptions`, {
            method: "POST",
            credentials: "include",
            body: formData
        });

        const result = await response.json();

        if (response.ok) {
            status.textContent = "Prescription uploaded successfully. Status: Pending Review.";
            fileInput.value = "";
        } else {
            status.textContent = result.error || "Upload failed.";
        }
    } catch (error) {
        console.error(error);
        status.textContent = "Cannot connect to backend.";
    }
});


async function loadAdminPrescriptions() {
    const container = document.getElementById("adminPrescriptions");

    if (!container) return;

    const user = getCurrentUser();

    if (!user || user.role !== "admin") {
        container.textContent = "Admin access required.";
        return;
    }

    container.textContent = "Loading prescriptions...";

    try {
        const [prescriptionResponse, medicineResponse] = await Promise.all([
            fetch(`${API}/prescriptions`, { credentials: "include" }),
            fetch(`${API}/medicines`)
        ]);

        const prescriptions = await prescriptionResponse.json();
        const medicines = await medicineResponse.json();

        if (!prescriptionResponse.ok || !medicineResponse.ok) {
            throw new Error("Unable to load data.");
        }

        if (prescriptions.length === 0) {
            container.textContent = "No prescriptions uploaded yet.";
            return;
        }

        container.innerHTML = prescriptions.map(p => `
            <div class="admin-prescription-card">
                <h3>${p.patient}</h3>
                <p>File: ${p.file_name}</p>

                <button class="btn btn-outline"
                    onclick="viewPrescription(${p.id})">
                    View Prescription
                </button>

                <p>Status: ${p.status}</p>
                <p>Uploaded: ${p.uploaded_at}</p>

                ${p.status === "Pending Review" ? `
                    <h4>Select medicines written on the prescription</h4>

                    <div class="prescription-medicine-list">
                        ${medicines.map(m => `
                            <label>
                                <input type="checkbox"
                                    class="prescribed-medicine"
                                    value="${m.name}"
                                    data-prescription="${p.id}">
                                ${m.name}
                            </label>
                        `).join("")}
                    </div>

                    <textarea
                        id="notes-${p.id}"
                        placeholder="Enter review notes">
                    </textarea>

                    <button class="btn btn-primary"
                        onclick="reviewPrescription(${p.id}, 'Approved')">
                        Approve
                    </button>

                    <button class="btn btn-outline"
                        onclick="reviewPrescription(${p.id}, 'Rejected')">
                        Reject
                    </button>
                ` : `
                    <p><strong>Review notes:</strong>
                        ${p.review_notes || "No notes added."}
                    </p>
                    <p>This prescription has already been reviewed.</p>
                `}
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to load prescriptions.";
    }
}

document.addEventListener("DOMContentLoaded", loadAdminPrescriptions);


async function reviewPrescription(id, status) {
    const notes = document.getElementById(`notes-${id}`)?.value || "";

    const prescribedMedicines = Array.from(
        document.querySelectorAll(
            `.prescribed-medicine[data-prescription="${id}"]:checked`
        )
    ).map(checkbox => checkbox.value);

    if (status === "Approved" && prescribedMedicines.length === 0) {
        alert("Please select at least one prescribed medicine.");
        return;
    }

    try {
        const response = await fetch(`${API}/prescriptions/${id}/review`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                status: status,
                review_notes: notes,
                prescribed_medicines: prescribedMedicines
            })
        });

        const result = await response.json();

        if (response.ok) {
            alert(`Prescription ${status} successfully!`);
            await loadAdminPrescriptions();
        } else {
            alert(result.error || "Review failed.");
        }

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
}

// =====================================
// ADMIN - ORDER MANAGEMENT
// =====================================

async function loadAdminOrders() {
    const container = document.getElementById("adminOrders");

    if (!container) return;

    const user = getCurrentUser();

    if (!user || user.role !== "admin") {
        container.textContent = "Admin access required.";
        return;
    }

    container.textContent = "Loading orders...";

    try {
        const response = await fetch(`${API}/orders`, {
            credentials: "include"
        });

        const orders = await response.json();

        if (!response.ok) {
            container.textContent = orders.error || "Unable to load orders.";
            return;
        }

        if (orders.length === 0) {
            container.textContent = "No orders received yet.";
            return;
        }

        const statuses = [
            "Placed",
            "Confirmed",
            "Packed",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        container.innerHTML = orders.map(order => `
            <div class="admin-order-card">
                <h3>Order #${order.id}</h3>
                <p><b>Total:</b> ₹${Number(order.total).toFixed(2)}</p>
                <p><b>Medicines:</b> ${
                    order.items.map(item =>
                        `${item.name} × ${item.quantity}`
                    ).join(", ")
                }</p>
                <p><b>Customer:</b> ${order.address}</p>
                <p><b>Phone:</b> ${order.phone}</p>
                <p><b>City:</b> ${order.city} - ${order.pin}</p>
                <p><b>Payment:</b> ${order.payment}</p>
                <p><b>Payment Status:</b> ${order.payment_status}</p>

                <label>Order Status:</label>
                <select id="order-status-${order.id}">
                    ${statuses.map(status => `
                        <option value="${status}"
                            ${order.status === status ? "selected" : ""}>
                            ${status}
                        </option>
                    `).join("")}
                </select>

                <button class="btn btn-primary"
                    onclick="updateAdminOrderStatus(${order.id})">
                    Update Status
                </button>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Cannot connect to backend.";
    }
}

async function updateAdminOrderStatus(orderId) {
    const status = document.getElementById(
        `order-status-${orderId}`
    ).value;

    try {
        const response = await fetch(
            `${API}/orders/${orderId}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({ status })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to update order.");
            return;
        }

        alert("Order status updated successfully!");
        await loadAdminOrders();

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
}

document.addEventListener("DOMContentLoaded", loadAdminOrders);

async function loadMyPrescriptions() {
    const container = document.getElementById("myPrescriptions");

    if (!container) return;

    try {
        const response = await fetch(`${API}/my-prescriptions`, {
            credentials: "include"
        });

        const prescriptions = await response.json();

        if (!response.ok) {
            container.textContent = prescriptions.error || "Unable to load prescriptions.";
            return;
        }

        if (prescriptions.length === 0) {
            container.textContent = "You haven't uploaded any prescriptions yet.";
            return;
        }

        container.innerHTML = prescriptions.map(p => `
            <div class="card">
                <h3>${p.file_name}</h3>
                <p><strong>Status:</strong> ${p.status}</p>
                <p><strong>Uploaded:</strong> ${p.uploaded_at}</p>
                <p><strong>Review notes:</strong> ${p.review_notes || "No notes yet."}</p>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Cannot connect to backend.";
    }
}

document.addEventListener("DOMContentLoaded", loadMyPrescriptions);
function viewPrescription(id) {
    const url = `${API}/prescriptions/${id}/file`;

    fetch(url, {
        credentials: "include"
    })
    .then(async response => {
        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.error || "Unable to open prescription.");
        }

        return response.blob();
    })
    .then(blob => {
        const fileURL = URL.createObjectURL(blob);
        window.open(fileURL, "_blank");

        setTimeout(() => URL.revokeObjectURL(fileURL), 60000);
    })
    .catch(error => {
        alert(error.message);
    });
}
async function loadAdminMedicines() {
    const container = document.getElementById("adminMedicines");

    if (!container) return;

    const user = getCurrentUser();

    if (!user || user.role !== "admin") {
        container.textContent = "Admin access required.";
        return;
    }

    container.textContent = "Loading medicines...";

    try {
        const response = await fetch(`${API}/admin/medicines`, {
            credentials: "include"
        });

        const medicines = await response.json();

        if (!response.ok) {
            container.textContent = medicines.error || "Unable to load medicines.";
            return;
        }

        if (medicines.length === 0) {
            container.textContent = "No medicines found.";
            return;
        }

        container.innerHTML = medicines.map(m => `
            <div class="admin-prescription-card">
                <h3>${m.name}</h3>
                <p><strong>Category:</strong> ${m.category || "General"}</p>
                <p><strong>Description:</strong> ${m.description || "Not available"}</p>
                <p><strong>Price:</strong> ₹${m.price}</p>
                <p><strong>Stock:</strong> ${m.stock}</p>
                <p><strong>Prescription Required:</strong>
                    ${m.requires_prescription ? "Yes" : "No"}
                </p>
                <p><strong>Status:</strong>
                    ${m.is_active ? "Active" : "Inactive"}
                </p>
                <button class="btn btn-primary"
                    onclick="editMedicine(${m.id})">
                    Edit Medicine
                </button>
                    <button class="btn btn-outline"
                    onclick="toggleMedicine(${m.id})">
                    ${m.is_active ? "Deactivate" : "Activate"}
                </button>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Cannot connect to backend.";
    }
}

document.addEventListener("DOMContentLoaded", loadAdminMedicines);
document.getElementById("addMedicineForm")?.addEventListener("submit", async function(event) {
    event.preventDefault();

    const message = document.getElementById("medicineMessage");

    const medicine = {
        name: document.getElementById("medName").value.trim(),
        category: document.getElementById("medCategory").value.trim(),
        description: document.getElementById("medDescription").value.trim(),
        price: Number(document.getElementById("medPrice").value),
        stock: Number(document.getElementById("medStock").value),
        requires_prescription: document.getElementById("medPrescription").checked
    };

    try {
        const response = await fetch(`${API}/admin/medicines`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(medicine)
        });

        const result = await response.json();

        if (response.ok) {
            message.textContent = "Medicine added successfully!";
            this.reset();
            await loadAdminMedicines();
        } else {
            message.textContent = result.error || "Unable to add medicine.";
        }

    } catch (error) {
        console.error(error);
        message.textContent = "Cannot connect to backend.";
    }
});

async function editMedicine(id) {
    try {
        const response = await fetch(`${API}/admin/medicines`, {
            credentials: "include"
        });

        const medicines = await response.json();

        if (!response.ok) {
            alert("Unable to load medicines.");
            return;
        }

        const medicine = medicines.find(m => m.id === id);

        if (!medicine) {
            alert("Medicine not found.");
            return;
        }

        const name = prompt("Enter medicine name:", medicine.name);
        if (name === null || !name.trim()) return;

        const category = prompt("Enter category:", medicine.category || "");
        if (category === null) return;

        const description = prompt("Enter description:", medicine.description || "");
        if (description === null) return;

        const price = prompt("Enter price:", medicine.price);
        if (price === null) return;

        const stock = prompt("Enter stock quantity:", medicine.stock);
        if (stock === null) return;

        const prescription = confirm(
            "Does this medicine require a prescription?\n\nCurrent setting: " +
            (medicine.requires_prescription ? "Yes" : "No")
        );

        const updatedMedicine = {
            name: name.trim(),
            category: category.trim(),
            description: description.trim(),
            price: Number(price),
            stock: Number(stock),
            requires_prescription: prescription
        };

        if (
            !Number.isFinite(updatedMedicine.price) ||
            updatedMedicine.price <= 0 ||
            !Number.isInteger(updatedMedicine.stock) ||
            updatedMedicine.stock < 0
        ) {
            alert("Please enter valid medicine details.");
            return;
        }

        const updateResponse = await fetch(`${API}/admin/medicines/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(updatedMedicine)
        });

        const result = await updateResponse.json();

        if (updateResponse.ok) {
            alert("Medicine updated successfully!");
            await loadAdminMedicines();
        } else {
            alert(result.error || "Unable to update medicine.");
        }

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
}

async function toggleMedicine(id) {
    const confirmAction = confirm(
        "Are you sure you want to change this medicine's status?"
    );

    if (!confirmAction) return;

    try {
        const response = await fetch(`${API}/admin/medicines/${id}/toggle`, {
            method: "PUT",
            credentials: "include"
        });

        const result = await response.json();

        if (response.ok) {
            alert("Medicine status updated successfully!");
            await loadAdminMedicines();
        } else {
            alert(result.error || "Unable to update medicine status.");
        }

    } catch (error) {
        console.error(error);
        alert("Cannot connect to backend.");
    }
}

document.getElementById("adminLogout")?.addEventListener("click", async () => {
    try {
        await fetch(`${API}/logout`, {
            method: "POST",
            credentials: "include"
        });

        sessionStorage.removeItem("mc_current_user");
        window.location.href = "login.html";

    } catch (error) {
        console.error(error);
        alert("Unable to logout. Please try again.");
    }
});
