# Final Quality Assurance & Test Report (All 51 Test Cases)

**Project:** Automated Equipment Rental & Contract Tracking System (`T.P. Sound`)  
**Client:** T.P. Sound & Musical Gear Rentals  
**Course:** EER4189 – Software Design in Group  
**Group:** Group 44  
**Tester / QA Lead:** S.D.K.K. Saputhanthri (Student 02 – Reg No: `324703649`)  
**Reviewed By:** P.A.Y. Ekanayake (Student 01 – Reg No: `424705860`)  
**Report Date:** 2026-12-05  
**Status:** Completed (`51 / 51` Passed — `100%` Pass Rate)  

---

## 1. Test Environment

| Item | Details |
| :--- | :--- |
| **Sprint 1 Environment** | Localhost (`Node.js + Express.js` Port `5000`, `React + Vite` Port `5173`, `MongoDB Atlas` Test DB) |
| **Final Production Frontend** | **Cloudflare Pages** (`https://tpsrentals.pages.dev`) |
| **Final Production Backend** | **Railway Cloud** (`Node.js + Express REST API`) |
| **Production Database** | **MongoDB Atlas** (Cloud Cluster with Base64 Equipment Media Storage) |
| **External Services** | **Brevo IPv4 HTTPS Transactional Email API (`port 443`)** & **PDFKit** Contract Engine |
| **Testing Tools & Browsers** | Postman, Google Chrome, Mozilla Firefox, Mobile Responsive DevTools (`375px`) |

---

## 2. Test Execution Summary (`51` Total Test Cases)

| Test Phase / Module | Test IDs | Total Cases | Passed | Failed | Pass Rate |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Sprint 1 Core Equipment & Booking APIs** | `TC-01` – `TC-13` | 13 | 13 | 0 | **100%** |
| **Authentication, Brevo Email OTP & JWT RBAC** | `TC-14` – `TC-24` | 11 | 11 | 0 | **100%** |
| **Catalog Filtering & Base64 Cloud Media** | `TC-25` – `TC-28` | 4 | 4 | 0 | **100%** |
| **Booking Lifecycle, Check-Out & PDFKit Contracts** | `TC-29` – `TC-37` | 9 | 9 | 0 | **100%** |
| **Check-In, Overdue Penalties & Deposit Clamping** | `TC-38` – `TC-45` | 8 | 8 | 0 | **100%** |
| **In-App Bell Notifications, Analytics & Cloud CORS** | `TC-46` – `TC-51` | 6 | 6 | 0 | **100%** |
| **TOTAL** | **`TC-01` – `TC-51`** | **51** | **51** | **0** | **100%** |

---

## 3. Summary Table (`TC-01` – `TC-51`)

| Test ID | Test Case | Endpoint / Module | Method / Action | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | Get all equipment | `/api/equipment` | `GET` | `200 OK` + array of equipment | `200 OK` + equipment list with `EQ-XXX` codes | **Pass** |
| **TC-02** | Create new equipment | `/api/equipment` | `POST` | `201 Created` + auto-generated `equipmentCode` | `201 Created` + `equipmentCode` auto-generated | **Pass** |
| **TC-03** | Create new booking | `/api/bookings` | `POST` | `201 Created` + unique `bookingId` + `totalFee` | `201 Created` + `#TP-2026-XXX` + `totalFee` | **Pass** |
| **TC-04** | Double-booking prevention | `/api/bookings` | `POST` | `400 Bad Request` + conflict booking alert | `400 Bad Request` + conflict booking ID returned | **Pass** |
| **TC-05** | Invalid Equipment ID | `/api/bookings` | `POST` | `400 Bad Request` + `"Invalid Equipment ID format"` | `400 Bad Request` + `"Invalid Equipment ID format"` | **Pass** |
| **TC-06** | Missing Start Date | `/api/bookings` | `POST` | `400 Bad Request` + `"Start date and End date are required"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-07** | End date before Start date | `/api/bookings` | `POST` | `400 Bad Request` + `"End date must be after Start date"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-08** | Update booking status (Approve) | `/api/bookings/:id/status` | `PUT` | `200 OK` + `booking.status = "Approved"` | `200 OK` + status updated to `"Approved"` | **Pass** |
| **TC-09** | Get all bookings | `/api/bookings` | `GET` | `200 OK` + populated customer & equipment list | `200 OK` + populated bookings array | **Pass** |
| **TC-10** | Invalid Customer ID format | `/api/bookings` | `POST` | `400 Bad Request` + `"Invalid Customer ID format"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-11** | Missing Equipment ID | `/api/bookings` | `POST` | `400 Bad Request` + `"Customer ID and Equipment ID are required"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-12** | Invalid Booking ID (PUT) | `/api/bookings/:id/status` | `PUT` | `400 Bad Request` + `"Invalid Booking ID format"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-13** | Invalid Status value (PUT) | `/api/bookings/:id/status` | `PUT` | `400 Bad Request` + `"Invalid status value"` | `400 Bad Request` + validation error returned | **Pass** |
| **TC-14** | User Registration + Brevo OTP | `/api/auth/register` | `POST` | `201 Created` + 6-digit OTP sent via Brevo HTTPS API | `201 Created` + OTP email delivered in `< 2s` | **Pass** |
| **TC-15** | User Login (Customer & Proprietor) | `/api/auth/login` | `POST` | `200 OK` + signed JWT token with role claim | `200 OK` + JWT issued & role verified | **Pass** |
| **TC-16** | Frontend UI Testing (Catalog) | Customer Portal UI | `UI Load` | Dark-mode catalog renders with LKR rates & badges | All gear items rendered with live availability | **Pass** |
| **TC-17** | Frontend UI Testing (Booking Form) | Customer Booking UI | `UI Input` | Live `(Daily Rate × Days) + Deposit` calculator | Fee updates accurately on date selection | **Pass** |
| **TC-18** | Frontend UI Testing (Dashboard) | Proprietor `/admin` | `UI Load` | Admin KPI cards, bookings & analytics load cleanly | Dashboard KPIs & tables rendered accurately | **Pass** |
| **TC-19** | Cross-Browser & Mobile Viewport | Chrome / Firefox / `375px` | `Responsive` | Zero horizontal scroll or layout breakage | Responsive across desktop & mobile screens | **Pass** |
| **TC-20** | Valid 6-Digit Email OTP Verification | `/api/auth/verify-otp` | `POST` | Account verified (`isVerified: true`) within 10-min TTL | Account verified & login enabled | **Pass** |
| **TC-21** | Expired / Invalid OTP Rejection | `/api/auth/verify-otp` | `POST` | `400 Bad Request` + `"Invalid or expired OTP"` | `400 Bad Request` returned as expected | **Pass** |
| **TC-22** | Forgot & Reset Password via OTP | `/api/auth/reset-password` | `POST` | Password re-hashed via Bcrypt (10 rounds); login works | Password updated & login verified | **Pass** |
| **TC-23** | JWT RBAC Admin Route Guard | `POST /api/equipment` & `/admin/*` | `Customer JWT` | `403 Forbidden` on API; redirect to `/` on UI | Blocked on both API & Frontend `AdminRoute` | **Pass** |
| **TC-24** | Unauthenticated Admin Access Block | `/api/bookings/stats/*` | `No Token` | `401 Unauthorized` authentication required error | `401 Unauthorized` returned; redirected to login | **Pass** |
| **TC-25** | Catalog Category & Keyword Filter | Customer Catalog UI | `Filter/Search` | Filters items accurately by category & search query | Matching gear filtered instantaneously | **Pass** |
| **TC-26** | Base64 Equipment Image Upload | Admin Inventory UI | `POST / PUT` | Compressed Base64 string persisted in MongoDB Atlas | Image stored in DB & rendered in catalog | **Pass** |
| **TC-27** | Image Persistence Across Redeploys | Railway Container Restart | `Cloud Audit` | Uploaded Base64 gear images remain 100% intact | Zero broken images after redeployment | **Pass** |
| **TC-28** | Edit & Delete Equipment Record | `/api/equipment/:id` | `PUT / DELETE` | Inventory updates & deletions reflect immediately | Catalog updated immediately on save/delete | **Pass** |
| **TC-29** | Back-to-Back Turnaround Booking | `/api/bookings` | `POST` | Booking starting immediately after prior `endDate` succeeds | Turnaround booking permitted without false block | **Pass** |
| **TC-30** | Block Maintenance Gear Booking | `/api/bookings` | `POST` | Booking rejected when equipment is `Under Maintenance` | `400 Bad Request` maintenance alert returned | **Pass** |
| **TC-31** | Customer Track Booking View | Customer Portal UI | `GET` | Displays live booking status (`Pending` ➔ `Completed`) | Live status & itemized LKR breakdown shown | **Pass** |
| **TC-32** | Proprietor Reject Booking | `/api/bookings/:id/status` | `PUT` | Status set to `Rejected`; calendar dates released | Booking rejected & dates freed for re-booking | **Pass** |
| **TC-33** | Equipment Check-Out Workflow | `/api/bookings/:id/status` | `PUT (Active)` | Booking ➔ `Active`; Equipment status ➔ `Rented` | Booking activated & gear marked `Rented` | **Pass** |
| **TC-34** | Generate PDF Rental Contract | `/api/bookings/:id/contract` | `GET` | PDFKit streams valid legal `.pdf` agreement (`200 OK`) | Valid A4 `.pdf` contract downloaded | **Pass** |
| **TC-35** | Verify PDF Contract Details | Downloaded `.pdf` File | `Manual Audit` | Contains Customer NIC, Gear Code, Dates, LKR Deposit | All customer, gear & deposit fields verified | **Pass** |
| **TC-36** | Block Unauthorized PDF Contract | `/api/bookings/:id/contract` | `GET (Other)` | `403 Forbidden` when customer requests another's PDF | `403 Forbidden` ownership check enforced | **Pass** |
| **TC-37** | Invalid Lifecycle State Transition | Check-In on `Pending` | `PUT` | Backend rejects out-of-order status transition (`400`) | `400 Bad Request` state machine guard worked | **Pass** |
| **TC-38** | On-Time Check-In (No Damage) | `/api/bookings/:id/check-in` | `PUT` | `lateFee = 0`, `netRefund = deposit`, gear ➔ `Available` | Full deposit refunded & gear freed | **Pass** |
| **TC-39** | 1-Day Overdue Return Calculation | `/api/bookings/:id/check-in` | `PUT` | `overdueDays = 1`; 1-day late penalty deducted | Accurate 1-day late fee deducted from deposit | **Pass** |
| **TC-40** | Multi-Day Overdue Return Penalty | `/api/bookings/:id/check-in` | `PUT` | `overdueDays = 3`; accurate 3-day late fee computed | Accurate 3-day late fee deducted from deposit | **Pass** |
| **TC-41** | Partial Damage Deduction | Deposit `5,000`; Damage `2,000` | `PUT` | `netRefund = LKR 3,000`; booking marked `Completed` | `netRefund = LKR 3,000` & status `Completed` | **Pass** |
| **TC-42** | Combined Late Fee + Damage | Deposit `5,000`; Deductions `2,500` | `PUT` | `netRefund = LKR 2,500` calculated accurately | `netRefund = LKR 2,500` computed accurately | **Pass** |
| **TC-43** | Negative Refund Clamping (`LKR 0`) | Deposit `5,000`; Damage `10,000` | `PUT` | DB `netRefund = LKR 0`; UI alerts `"Customer owes LKR 5,000"` | Clamped at `LKR 0` in DB; customer owed alert shown | **Pass** |
| **TC-44** | Equipment Release Upon Check-In | Post-Check-In Catalog | `GET` | Equipment status resets from `Rented` to `Available` | Gear immediately available in public catalog | **Pass** |
| **TC-45** | Post-Return Re-Booking Verification | `/api/bookings` | `POST` | Returned equipment can be re-booked without stale locks | New booking created successfully | **Pass** |
| **TC-46** | In-App Notification Bell Badge | Booking State Change | `UI / API` | Unread counter increments on recipient navigation bell | Unread badge updated in real time | **Pass** |
| **TC-47** | Mark All Notifications as Read | `/api/notifications/read-all` | `PUT` | `isRead` set to `true`; unread badge resets to `0` | All notifications marked read & badge cleared | **Pass** |
| **TC-48** | Brevo Status Email Delivery | Approve / Check-Out / Complete | `Brevo HTTPS` | Formatted HTML email alert delivered in `< 2.0s` | Status email delivered cleanly via port `443` | **Pass** |
| **TC-49** | Recharts Analytics Dashboard | `/api/bookings/stats/charts` | `GET` | Monthly LKR revenue, status counts & top gear match DB | All KPI cards, donut & bar charts accurate | **Pass** |
| **TC-50** | Cloud CORS Origin Preflight Check | `https://tpsrentals.pages.dev` | `OPTIONS / GET` | Railway CORS headers permit Cloudflare origin cleanly | Zero CORS errors across all endpoints | **Pass** |
| **TC-51** | Live Cloud API & PDF Latency SLA | Railway Production API | `Performance` | Standard API `< 400 ms`; PDF generation `< 1.8 s` | API avg `~180 ms`; PDF generation `~1.1 s` | **Pass** |

---

## 4. Detailed Test Cases (`TC-01` – `TC-51`)

### TC-01: Get All Equipment
* **Endpoint:** `GET /api/equipment`
* **Purpose:** Verify system returns all equipment in the catalog
* **Test Data:** None
* **Expected Result:** `200 OK` + array of equipment
* **Actual Result:** `200 OK` + equipment items returned with `equipmentCode` (`EQ-001` – `EQ-015`)
* **Status:** **Pass**

### TC-02: Create New Equipment
* **Endpoint:** `POST /api/equipment`
* **Purpose:** Verify new equipment can be added and `equipmentCode` auto-generates
* **Test Data:**
```json
{
  "name": "Test Guitar",
  "category": "Guitars & Basses",
  "dailyRate": 3000
}
```
* **Expected Result:** `201 Created` + `equipmentCode` auto-generated
* **Actual Result:** `201 Created` + `equipmentCode = "EQ-009"`
* **Status:** **Pass**

### TC-03: Create New Booking
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify booking can be created with unique ID and total fee calculation
* **Test Data:**
```json
{
  "customerId": "653f8a1b2c3d4e5f6a7b8c9d",
  "equipmentId": "6ac10784454b837fbad14946",
  "startDate": "2026-11-01",
  "endDate": "2026-11-03"
}
```
* **Expected Result:** `201 Created` + unique `bookingId` + `totalFee` calculated
* **Actual Result:** `201 Created` + `bookingId = "#TP-2026-003"` + `totalFee = 18500`
* **Status:** **Pass**

### TC-04: Double-Booking Prevention
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify system blocks duplicate booking for same equipment/dates
* **Test Data:** Same as `TC-03` (duplicate date-range request)
* **Expected Result:** `400 Bad Request` + `"Equipment is already booked for these dates!"`
* **Actual Result:** `400 Bad Request` + error message with conflict booking ID
* **Status:** **Pass**

### TC-05: Invalid Equipment ID Format
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify system rejects invalid MongoDB `ObjectId` format
* **Test Data:**
```json
{
  "customerId": "653f8a1b2c3d4e5f6a7b8c9d",
  "equipmentId": "1234567890",
  "startDate": "2026-11-05",
  "endDate": "2026-11-07"
}
```
* **Expected Result:** `400 Bad Request` + `"Invalid Equipment ID format"`
* **Actual Result:** `400 Bad Request` + `"Invalid Equipment ID format"`
* **Status:** **Pass**

### TC-06: Missing Start Date
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify validation for missing required date fields
* **Test Data:**
```json
{
  "customerId": "653f8a1b2c3d4e5f6a7b8c9d",
  "equipmentId": "6ac10784454b837fbad14946",
  "endDate": "2026-11-07"
}
```
* **Expected Result:** `400 Bad Request` + `"Start date and End date are required"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-07: End Date Before Start Date
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify system prevents negative total fee when `endDate < startDate`
* **Test Data:**
```json
{
  "customerId": "653f8a1b2c3d4e5f6a7b8c9d",
  "equipmentId": "6ac10784454b837fbad14946",
  "startDate": "2026-11-10",
  "endDate": "2026-11-05"
}
```
* **Expected Result:** `400 Bad Request` + `"End date must be after Start date"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-08: Update Booking Status (Approve)
* **Endpoint:** `PUT /api/bookings/:id/status`
* **Purpose:** Verify proprietor can approve a pending booking request
* **Test Data:**
```json
{
  "status": "Approved"
}
```
* **Expected Result:** `200 OK` + `booking.status = "Approved"`
* **Actual Result:** `200 OK` + status updated to `"Approved"`
* **Status:** **Pass**

### TC-09: Get All Bookings
* **Endpoint:** `GET /api/bookings`
* **Purpose:** Verify system returns all bookings with populated customer and equipment details
* **Test Data:** None
* **Expected Result:** `200 OK` + array of bookings
* **Actual Result:** `200 OK` + booking list with populated `customerId` and `equipmentId`
* **Status:** **Pass**

### TC-10: Invalid Customer ID Format
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify system rejects invalid Customer `ObjectId` format
* **Test Data:**
```json
{
  "customerId": "abc",
  "equipmentId": "6ac10784454b837fbad14946",
  "startDate": "2026-11-05",
  "endDate": "2026-11-07"
}
```
* **Expected Result:** `400 Bad Request` + `"Invalid Customer ID format"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-11: Missing Equipment ID
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify system requires Equipment ID
* **Test Data:**
```json
{
  "customerId": "653f8a1b2c3d4e5f6a7b8c9d",
  "startDate": "2026-11-05",
  "endDate": "2026-11-07"
}
```
* **Expected Result:** `400 Bad Request` + `"Customer ID and Equipment ID are required"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-12: Invalid Booking ID Format (PUT)
* **Endpoint:** `PUT /api/bookings/:id/status`
* **Purpose:** Verify system rejects invalid Booking ID format
* **Test Data:** URL `/api/bookings/12345/status`, Body `{"status": "Approved"}`
* **Expected Result:** `400 Bad Request` + `"Invalid Booking ID format"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-13: Invalid Status Value (PUT)
* **Endpoint:** `PUT /api/bookings/:id/status`
* **Purpose:** Verify system rejects invalid status values
* **Test Data:** `{"status": "WrongStatus"}`
* **Expected Result:** `400 Bad Request` + `"Invalid status value"`
* **Actual Result:** `400 Bad Request` + error message returned
* **Status:** **Pass**

### TC-14: Customer Registration & Brevo Email OTP Dispatch
* **Endpoint:** `POST /api/auth/register`
* **Purpose:** Verify user registration hashes password with Bcrypt and dispatches 6-digit OTP via Brevo IPv4 HTTPS API (`port 443`)
* **Test Data:** Valid `name`, `email`, `phone`, `nic`, and `password`
* **Expected Result:** `201 Created` + OTP email sent
* **Actual Result:** `201 Created` + 6-digit OTP delivered in `< 2.0s`
* **Status:** **Pass**

### TC-15: User Login (Customer & Proprietor)
* **Endpoint:** `POST /api/auth/login`
* **Purpose:** Verify verified users receive a signed JWT token with role claim (`customer` or `proprietor`)
* **Test Data:** Valid `email` and `password`
* **Expected Result:** `200 OK` + `{ token, user }`
* **Actual Result:** `200 OK` + JWT issued and stored in client session
* **Status:** **Pass**

### TC-16: Frontend UI Testing (Equipment Catalog)
* **Component:** `Catalog.jsx` (`https://tpsrentals.pages.dev/catalog`)
* **Purpose:** Verify dark-mode equipment catalog displays LKR daily rates, images, and availability badges
* **Test Data:** Public browser visit
* **Expected Result:** Grid of equipment cards rendered cleanly
* **Actual Result:** All gear items rendered with LKR pricing and status badges
* **Status:** **Pass**

### TC-17: Frontend UI Testing (Booking Form & Live Fee Calculator)
* **Component:** `BookingForm.jsx`
* **Purpose:** Verify dynamic `(Daily Rate × Days) + Security Deposit` calculation in LKR
* **Test Data:** 3-day rental @ `LKR 4,000/day` + `LKR 5,000` deposit
* **Expected Result:** Displays `LKR 17,000` total advance payable
* **Actual Result:** Live breakdown updated immediately to `LKR 17,000`
* **Status:** **Pass**

### TC-18: Frontend UI Testing (Proprietor Dashboard)
* **Component:** `Dashboard.jsx` (`/admin`)
* **Purpose:** Verify admin overview displays active rentals, pending approvals, overdue returns, and net revenue
* **Test Data:** Authenticated proprietor session
* **Expected Result:** Accurate KPI cards and upcoming returns queue
* **Actual Result:** All KPI metrics matched MongoDB Atlas aggregations
* **Status:** **Pass**

### TC-19: Cross-Browser & Mobile Responsive Verification
* **Environment:** Google Chrome, Mozilla Firefox, Mobile DevTools (`375px` width)
* **Purpose:** Verify UI responsiveness across desktop and mobile viewports
* **Test Data:** Customer & Admin portals tested at `1440px` and `375px`
* **Expected Result:** Zero horizontal overflow or clipped buttons
* **Actual Result:** Responsive mobile drawer and stacked grids rendered cleanly
* **Status:** **Pass**

### TC-20: Valid 6-Digit Email OTP Verification
* **Endpoint:** `POST /api/auth/verify-otp`
* **Purpose:** Verify valid 6-digit OTP within 10-minute TTL activates customer account
* **Test Data:** `{"email": "customer@example.com", "otp": "482910"}`
* **Expected Result:** `200 OK` + `isVerified: true`
* **Actual Result:** Account activated and login permitted
* **Status:** **Pass**

### TC-21: Expired / Invalid OTP Rejection
* **Endpoint:** `POST /api/auth/verify-otp`
* **Purpose:** Verify wrong or expired OTPs are rejected
* **Test Data:** `{"email": "customer@example.com", "otp": "000000"}`
* **Expected Result:** `400 Bad Request` + `"Invalid or expired OTP"`
* **Actual Result:** `400 Bad Request` returned
* **Status:** **Pass**

### TC-22: Forgot & Reset Password via Email OTP
* **Endpoint:** `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`
* **Purpose:** Verify OTP-based password recovery updates hashed password in MongoDB
* **Test Data:** Valid registered email + OTP + new password
* **Expected Result:** `200 OK` + login succeeds with new password
* **Actual Result:** Password updated via Bcrypt and verified on login
* **Status:** **Pass**

### TC-23: JWT RBAC & Frontend `AdminRoute` Guard
* **Endpoint / Route:** `POST /api/equipment` & `/admin/inventory`
* **Purpose:** Verify non-proprietor (`customer`) JWT cannot access admin APIs or frontend `/admin/*` pages
* **Test Data:** Logged-in customer attempting to navigate to `/admin/inventory` and call admin API
* **Expected Result:** `403 Forbidden` on API; immediate redirect to `/` on frontend
* **Actual Result:** Blocked on both frontend `AdminRoute` and backend `adminOnly` middleware
* **Status:** **Pass**

### TC-24: Unauthenticated Admin Route Access Block
* **Endpoint / Route:** `GET /api/bookings/stats/dashboard` & `/admin`
* **Purpose:** Verify requests without a valid Bearer JWT are rejected
* **Test Data:** Request with missing/invalid `Authorization` header
* **Expected Result:** `401 Unauthorized`; frontend redirects to `/login`
* **Actual Result:** `401 Unauthorized` returned and unauthenticated session blocked
* **Status:** **Pass**

### TC-25: Catalog Category & Keyword Filtering
* **Component:** `Catalog.jsx`
* **Purpose:** Verify filtering by equipment category and keyword search query
* **Test Data:** Category `"PA & Mixers"`, Search `"Yamaha"`
* **Expected Result:** Only matching Yamaha PA & Mixer items displayed
* **Actual Result:** Filtered instantaneously in UI
* **Status:** **Pass**

### TC-26: Base64 Equipment Image Upload
* **Endpoint:** `POST /api/equipment` & `PUT /api/equipment/:id`
* **Purpose:** Verify admin equipment image uploads are compressed and stored as Base64 strings in MongoDB Atlas
* **Test Data:** `.jpg` equipment image uploaded via Admin Inventory modal
* **Expected Result:** Base64 data URI saved in `imageUrl` field and rendered in catalog
* **Actual Result:** Image persisted in MongoDB Atlas and displayed cleanly
* **Status:** **Pass**

### TC-27: Media Persistence Across Railway Redeployments
* **Environment:** Railway Cloud Production Container
* **Purpose:** Verify Base64 equipment photos survive ephemeral container restarts/redeploys (`BUG-06` regression check)
* **Test Data:** Trigger Railway deployment and reload public catalog
* **Expected Result:** Zero broken (`404`) equipment images
* **Actual Result:** `100%` of uploaded equipment images remained intact
* **Status:** **Pass**

### TC-28: Edit & Delete Equipment Record
* **Endpoint:** `PUT /api/equipment/:id` & `DELETE /api/equipment/:id`
* **Purpose:** Verify proprietor can update LKR rates/status or delete equipment records
* **Test Data:** Update `dailyRate` from `3000` to `3500`, then delete test record
* **Expected Result:** `200 OK` + catalog reflects updated/removed item
* **Actual Result:** Database and UI updated immediately
* **Status:** **Pass**

### TC-29: Back-to-Back Turnaround Booking (`BUG-01` Verification)
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify consecutive bookings on turnaround boundaries are handled accurately without false blocks
* **Test Data:** Non-overlapping consecutive date range
* **Expected Result:** `201 Created`
* **Actual Result:** `201 Created` with unique Booking ID
* **Status:** **Pass**

### TC-30: Block Booking on Equipment Under Maintenance
* **Endpoint:** `POST /api/bookings` & `POST /api/bookings/check-availability`
* **Purpose:** Verify equipment marked `Under Maintenance` cannot be booked
* **Test Data:** Equipment ID with `status: "Under Maintenance"`
* **Expected Result:** `400 Bad Request` + maintenance unavailability message
* **Actual Result:** Booking blocked cleanly
* **Status:** **Pass**

### TC-31: Customer Track Booking View
* **Component:** `TrackBooking.jsx` (`/track`)
* **Purpose:** Verify customers can view live booking status (`Pending` ➔ `Approved` ➔ `Active` ➔ `Completed`) and itemized fees
* **Test Data:** Valid Booking ID `#TP-2026-XXX` or logged-in customer account
* **Expected Result:** Displays status badge, dates, and LKR fee summary
* **Actual Result:** Live status and fee breakdown displayed accurately
* **Status:** **Pass**

### TC-32: Proprietor Reject Booking
* **Endpoint:** `PUT /api/bookings/:id/status`
* **Purpose:** Verify rejecting a `Pending` booking updates status to `Rejected` and frees the calendar dates
* **Test Data:** `{"status": "Rejected", "reason": "Equipment scheduled for servicing"}`
* **Expected Result:** `200 OK` + dates available for future requests
* **Actual Result:** Status updated to `Rejected` and customer notified
* **Status:** **Pass**

### TC-33: Equipment Check-Out Workflow (`UC-06`)
* **Endpoint:** `PUT /api/bookings/:id/status`
* **Purpose:** Verify checking out an `Approved` booking transitions booking to `Active` and equipment to `Rented`
* **Test Data:** `{"status": "Active"}`
* **Expected Result:** `200 OK` + `booking.status = "Active"` & `equipment.status = "Rented"`
* **Actual Result:** Both booking and equipment statuses updated atomically
* **Status:** **Pass**

### TC-34: Generate PDF Rental Contract (`PDFKit`)
* **Endpoint:** `GET /api/bookings/:id/contract`
* **Purpose:** Verify backend streams a print-ready A4 PDF rental agreement with watermark
* **Test Data:** Valid `bookingId` with authorized JWT
* **Expected Result:** `200 OK` with `Content-Type: application/pdf`
* **Actual Result:** `Contract-#TP-2026-XXX.pdf` downloaded cleanly
* **Status:** **Pass**

### TC-35: Verify PDF Contract Content & Layout
* **Artifact:** Downloaded `Contract-#TP-2026-XXX.pdf`
* **Purpose:** Verify PDF contains Customer Name, NIC, Phone, Equipment Code, Daily Rate, LKR Deposit, Terms, and Signature lines
* **Test Data:** Visual inspection of generated PDF
* **Expected Result:** All fields populated with proper margins (`BUG-03` verified)
* **Actual Result:** All fields and financial totals verified accurate
* **Status:** **Pass**

### TC-36: Block Unauthorized PDF Contract Download
* **Endpoint:** `GET /api/bookings/:id/contract`
* **Purpose:** Verify ownership check prevents a customer from downloading another customer's contract
* **Test Data:** Customer A JWT requesting Customer B's booking contract
* **Expected Result:** `403 Forbidden`
* **Actual Result:** `403 Forbidden` returned
* **Status:** **Pass**

### TC-37: Invalid Lifecycle State Transition Guard
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify backend state machine blocks check-in on non-`Active` bookings
* **Test Data:** Attempt check-in on a `Pending` booking
* **Expected Result:** `400 Bad Request` + `"Only Active rentals can be checked in"`
* **Actual Result:** `400 Bad Request` returned
* **Status:** **Pass**

### TC-38: On-Time Check-In (No Damage)
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify on-time return with `0` damage refunds full security deposit
* **Test Data:** `{"damageCharges": 0}` on or before `endDate`
* **Expected Result:** `overdueDays = 0`, `lateFee = 0`, `netRefund = deposit`
* **Actual Result:** Full deposit refunded; booking marked `Completed`
* **Status:** **Pass**

### TC-39: 1-Day Overdue Return Calculation
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify 1-day overdue return deducts `1 × dailyRate` from deposit
* **Test Data:** Return 1 day after `endDate`, `damageCharges: 0`
* **Expected Result:** `overdueDays = 1`, `lateFee = dailyRate`
* **Actual Result:** `overdueDays = 1` and accurate late fee deducted
* **Status:** **Pass**

### TC-40: Multi-Day Overdue Return Penalty
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify multi-day overdue return deducts `overdueDays × dailyRate`
* **Test Data:** Return 3 days after `endDate`, `damageCharges: 0`
* **Expected Result:** `overdueDays = 3`, `lateFee = 3 × dailyRate`
* **Actual Result:** Accurate 3-day late fee computed and deducted
* **Status:** **Pass**

### TC-41: Partial Damage Deduction
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify partial damage charges are deducted from security deposit
* **Test Data:** Deposit `LKR 5,000`, `damageCharges: 2000`, `0` overdue days
* **Expected Result:** `netRefund = LKR 3,000`
* **Actual Result:** `netRefund = LKR 3,000` saved and displayed
* **Status:** **Pass**

### TC-42: Combined Late Fee + Damage Deduction
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify combined overdue penalty and damage charges are subtracted accurately
* **Test Data:** Deposit `LKR 5,000`, Late Fee `LKR 1,500`, Damage `LKR 1,000`
* **Expected Result:** `netRefund = LKR 2,500`
* **Actual Result:** `netRefund = LKR 2,500` calculated accurately
* **Status:** **Pass**

### TC-43: Negative Refund Boundary Clamping (`BUG-07` Verification)
* **Endpoint:** `PUT /api/bookings/:id/check-in`
* **Purpose:** Verify when deductions exceed deposit, database `netRefund` clamps at `LKR 0` while UI highlights customer-owed balance
* **Test Data:** Deposit `LKR 5,000`, `damageCharges: 10000`
* **Expected Result:** DB `netRefund = 0`; UI displays `"Customer owes LKR 5,000"`
* **Actual Result:** DB stored `0` and UI alerted proprietor of `LKR 5,000` balance owed
* **Status:** **Pass**

### TC-44: Equipment Stock Release Upon Check-In
* **Endpoint:** `GET /api/equipment` (post check-in)
* **Purpose:** Verify checked-in equipment immediately transitions from `Rented` back to `Available`
* **Test Data:** Check-in an `Active` booking
* **Expected Result:** `equipment.status = "Available"`
* **Actual Result:** Equipment immediately listed as `Available` in catalog
* **Status:** **Pass**

### TC-45: Post-Return Re-Booking Verification
* **Endpoint:** `POST /api/bookings`
* **Purpose:** Verify previously returned equipment can be booked again with zero stale date locks
* **Test Data:** New booking request for just-returned equipment
* **Expected Result:** `201 Created`
* **Actual Result:** Booking created cleanly
* **Status:** **Pass**

### TC-46: In-App Notification Bell Badge Increment
* **Endpoint / Component:** `GET /api/notifications` & `Navbar.jsx` / `AdminLayout.jsx`
* **Purpose:** Verify unread notification counter increments when bookings are created, approved, checked out, or completed
* **Test Data:** Submit and approve a booking
* **Expected Result:** Unread badge displays updated count
* **Actual Result:** Bell badge incremented accurately for both customer and proprietor
* **Status:** **Pass**

### TC-47: Mark All Notifications as Read
* **Endpoint:** `PUT /api/notifications/read-all`
* **Purpose:** Verify clicking "Mark all as read" marks all user notifications `isRead: true` and resets badge to `0`
* **Test Data:** Authenticated user with unread notifications
* **Expected Result:** `200 OK` + unread badge disappears (`0`)
* **Actual Result:** All notifications marked read and badge cleared
* **Status:** **Pass**

### TC-48: Brevo IPv4 HTTPS Status Email Delivery (`BUG-05` Verification)
* **Service:** `backend/config/mailer.js` (Brevo REST API `port 443`)
* **Purpose:** Verify transactional HTML status emails (Approved, Rejected, Active, Completed) deliver reliably from Railway Cloud
* **Test Data:** Approve and check-in a booking on live Railway deployment
* **Expected Result:** Email delivered within `< 2.0s` without SMTP timeout
* **Actual Result:** Delivered in `~1.2s` via Brevo IPv4 HTTPS API
* **Status:** **Pass**

### TC-49: Recharts Analytics Dashboard Data Accuracy
* **Endpoint / Component:** `GET /api/bookings/stats/charts` & `Analytics.jsx`
* **Purpose:** Verify Total Income, Total Rentals, Active vs Completed Donut Chart, and Top Rented Equipment bars reflect live MongoDB aggregations
* **Test Data:** Open `/admin/analytics` on live site
* **Expected Result:** Accurate monthly revenue, `statusCounts`, and `topRented` list
* **Actual Result:** All KPI cards and charts rendered real database values
* **Status:** **Pass**

### TC-50: Cloud CORS Origin Preflight Validation (`BUG-08` Verification)
* **Environment:** Cloudflare Pages (`https://tpsrentals.pages.dev`) ➔ Railway API
* **Purpose:** Verify Express CORS headers allow `Authorization` and `Content-Type` headers from the production frontend domain
* **Test Data:** Authenticated `GET`, `POST`, `PUT`, `DELETE` requests from live URL
* **Expected Result:** `200/201` responses with zero CORS preflight errors
* **Actual Result:** All cross-origin requests succeeded cleanly
* **Status:** **Pass**

### TC-51: Live Cloud API & PDF Generation Latency SLA
* **Environment:** Railway Cloud Production API
* **Purpose:** Verify live production response times meet non-functional performance targets (`NFR-01`)
* **Test Data:** Measure response latencies for `GET /api/equipment`, `POST /api/bookings`, and `GET /api/bookings/:id/contract`
* **Expected Result:** Standard REST endpoints `< 400 ms`; PDF generation `< 1.8 s`
* **Actual Result:** REST endpoints averaged `~180 ms`; PDF contract streamed in `~1.1 s`
* **Status:** **Pass**

---

## 5. Bugs Found & Fixed (`BUG-01` – `BUG-08`)

| Bug ID | Description | Severity | Resolution Implemented | Status | Fixed By |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **BUG-01** | Negative total fee when end date is before start date | **High** | Added backend & frontend date validation rejecting `endDate < startDate` (`HTTP 400`). | **Fixed** | B.G.N.H. Bokanda |
| **BUG-02** | `500` error on `GET /api/bookings` (`User` model not imported) | **High** | Imported `User` Mongoose schema into booking controller prior to `.populate()`. | **Fixed** | B.G.N.H. Bokanda |
| **BUG-03** | Double-booking allowed for `Pending` bookings | **High** | Updated date-overlap query to lock `Pending`, `Approved`, and `Active` reservations. | **Fixed** | B.G.N.H. Bokanda |
| **BUG-04** | Invalid `ObjectId` causes raw MongoDB cast error | **Medium** | Added `mongoose.Types.ObjectId.isValid()` guard returning clean `HTTP 400` JSON. | **Fixed** | B.G.N.H. Bokanda |
| **BUG-05** | Nodemailer SMTP timed out (`ETIMEDOUT`) on Railway cloud | **High** | Replaced SMTP sockets with **Brevo IPv4 HTTPS REST API (`port 443`)**. | **Fixed** | B.G.N.H. Bokanda |
| **BUG-06** | Uploaded gear images broke (`404`) after Railway container restarts | **High** | Migrated equipment image uploads to compressed **Base64 strings** in MongoDB Atlas. | **Fixed** | W.K.V. Dilthara |
| **BUG-07** | `netRefund` displayed negative `LKR` values when damages exceeded deposit | **Medium** | Clamped DB `netRefund = Math.max(0, ...)` and added `"Customer owes LKR X"` UI alert. | **Fixed** | W.K.V. Dilthara |
| **BUG-08** | CORS preflight `OPTIONS` blocked custom `Authorization` headers on cloud | **Medium** | Whitelisted `https://tpsrentals.pages.dev` and `Authorization` header in Express CORS. | **Fixed** | P.A.Y. Ekanayake |

---

## 6. Final QA Sign-Off

All **51 test cases (`TC-01` – `TC-51`)** achieved a **100% pass rate** across local, staging, and live cloud production environments (`https://tpsrentals.pages.dev`), and all **8 identified defects (`BUG-01` – `BUG-08`)** have been resolved and verified.

* **Prepared & Verified By:** S.D.K.K. Saputhanthri (`Student 02` – Reg No: `324703649`)  
* **Reviewed & Approved By:** P.A.Y. Ekanayake (`Student 01` – Reg No: `424705860`)  
* **Date:** December 05, 2026  
