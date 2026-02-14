# AEGIS Backend

**AEGIS (Advanced Educational Governance & Intelligence System)** is a comprehensive backend built with **Next.js 14 (App Router)** and **Supabase**. It powers the "Seven Pillars" of the AEGIS protocol, handling everything from identity and grievances to academic coursework and personal tasks.

## 🏛️ The Seven Pillars (Implemented)

1.  **Identity & Governance**: Role-based access control (Student, Faculty, Admin) using Supabase Auth.
2.  **Voice**: Grievance redressal system with **AI-powered** auto-tagging (Category & Priority).
3.  **Fate (Academic Mastery)**:
    *   **Courses**: Faculty create, students view.
    *   **Enrollments**: Students enroll in courses.
    *   **Attendance**: Faculty mark, students track.
    *   **Resources**: "Vault of Knowledge" for course materials.
4.  **Scholar's Ledger**: Personal task management for students.
5.  **Intelligence**: Admin dashboard with real-time analytics.

## 🚀 Getting Started

### Prerequisites
*   Node.js 18+
*   Supabase Project

### Installation

1.  Clone the repository:
    ```bash
    git clone <repo-url>
    cd aegis-backend
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  Configure Environment:
    Create a `.env.local` file with:
    ```bash
    NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
    SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
    ```

4.  Run Development Server:
    ```bash
    npm run dev
    ```
    The server will start at `http://localhost:3000`.

## 🧪 Testing and Verification

### Automated Verification
We have included a comprehensive script to verify all 7 pillars:
```bash
node scripts/verify-all.js
```

### Manual Testing
*   **Postman**: Import our [Postman Collection/Guide](../postman_guide.md) to test endpoints manually.
*   **Deployment**: See the [Deployment Guide](../deployment_guide.md) for Render deployment instructions.

## 📂 Project Structure

*   `/app/api` - API Routes (The core backend logic)
*   `/lib` - Shared utilities (Supabase clients, AI logic)
*   `/scripts` - Verification and data seeding scripts
*   `/supabase` - (Optional) Local Supabase config

## 📜 License
MIT
