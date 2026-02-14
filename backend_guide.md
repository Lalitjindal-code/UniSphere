# AEGIS Backend Guide

This document defines the backend architecture, responsibilities, and implementation strategy for the **AEGIS – Unified Campus System**, based on the "Seven Pillars" architectural protocol.

## 🎯 Backend Philosophy

The backend acts as the **control layer** between the UI and the database.

**Responsibilities:**
- Business logic execution
- Input validation (Zod/Manual)
- Secure data access (RLS + Server-Side Checks)
- Role enforcement (RBAC via Session & DB)
- API orchestration

**Flow:**
`Frontend → API Layer (Next.js) → Auth/Logic Layer → Supabase (DB/Auth) → Response`

---

## 🏗 Backend Architecture & Stack

### **Framework**
- **Next.js App Router (API Routes)**: `app/api/...`

### **Database & Auth**
- **Supabase**: PostgreSQL database and Authentication.
- **RBAC**: Roles (`student`, `faculty`, `authority`, `admin`) stored in `users` table.

---

## 🏛️ The Seven Pillars (Data Models & Logic)

### 🔴 PILLAR I: Identity & Governance (The Foundation)
**Status:** ✅ Mostly Implemented
- **Logic**:
    - **Auth**: Institute email restriction (handled in frontend/signup).
    - **RBAC**: Middleware protections and role checks in API routes.
    - **Admin Dashboard**: Logs system activity, manages user roles.
- **Endpoints**:
    - `POST /api/auth/signup` (Admin-client creation)
    - `POST /api/auth/login`
    - `GET /api/admin/stats` (System health/analytics)

### 🔴 PILLAR II: Voice (Grievance Management)
**Status:** ✅ Implemented
- **Workflow**: `Submitted` → `Under Review` → `In Progress` → `Resolved`.
- **Logic**:
    - **Submit**: Anonymous/Identified. Tags: Category, Priority, Location.
    - **Tracking**: Real-time status updates + Authority remarks.
    - **Intelligence**: Auto-priority based on keywords (e.g., "urgent" -> High).
- **Endpoints**:
    - `POST /api/grievances`
    - `GET /api/grievances` (Filter by status, category)
    - `PATCH /api/grievances/[id]` (Update Status/Remarks)

### 🔴 PILLAR III: Fate (Academic Mastery)
**Status:** 📝 Planned (Next Priority)
- **Features**:
    - **Destiny Manager**: Course enrollment, Credit calculator, Attendance logger.
    - **Vault of Knowledge**: Previous year papers, study materials.
    - **Chronos Calendar**: Exam schedules, deadlines.
- **Data Models**:
    - `courses` (id, code, name, credits, professor_id)
    - `enrollments` (student_id, course_id, semester)
    - `attendance` (student_id, course_id, date, status)
    - `resources` (id, title, course_id, file_url, tags)
    - `events` (id, title, date, type, course_id_optional)
- **Endpoints**:
    - `GET /api/courses`
    - `POST /api/enrollments`
    - `POST /api/attendance`
    - `GET /api/resources`

### 🔴 PILLAR IV: Opportunity (Internships & Tasks)
**Status:** 🚧 Partially Implemented
- **Features**:
    - **Professor's Call**: Faculty post internships (✅ Done).
    - **Scholar's Ledger**: Personal task manager (TODO).
- **Logic**:
    - **Opportunities**: Faculty create, Students apply.
    - **Ledger**: CRUD for student tasks (Title, Deadline, Status, Category).
- **Endpoints**:
    - `POST/GET /api/opportunities` (✅ Done)
    - `POST/GET /api/applications` (✅ Done)
    - `POST /api/tasks` (Scholar's Ledger - TODO)
    - `PATCH /api/tasks/[id]`

---

### 🟢 Bonus Pillars (Optional Expansion)

#### V. The Commons (Life & Trade)
- **Caravan Pool**: Ride-sharing listings.
- **Mercenary Guild**: Freelance gig marketplace.
- **Relic Recovery**: Lost & Found image listings.

#### VI. Connection (Community)
- **Hall of Echoes**: Threaded discussion forum.
- **Pathfinder's Map**: Campus navigation data.
- **Guardian's Flare**: SOS alert system.

#### VII. The Spirit (Clubs)
- **Guild Halls**: Club pages and event management.
- **Universal Array**: Admin announcements.

---

## ⏳ Development Roadmap

### ✅ Phase 1: Foundation & Identity (Completed)
- [x] Supabase Setup & Schemas
- [x] Auth Endpoints & Middleware
- [x] RBAC Logic

### ✅ Phase 2: Voice - Grievance System (Completed)
- [x] Full CRUD for Grievances
- [x] Status Workflow

### ✅ Phase 3: Opportunity Portal (Completed)
- [x] Faculty Postings & Student Applications
- [x] Application Status Workflow

### 🚧 Phase 4: Intelligence & Missing Core Features (Current Focus)
1.  **Pillar III (Fate)**: Implement Course & Resource APIs.
2.  **Pillar IV (Ledger)**: Implement Task Manager APIs.
3.  **Intelligence**: Add keyword-based priority suggestions.

---
**Last Updated**: `2026-02-14`
