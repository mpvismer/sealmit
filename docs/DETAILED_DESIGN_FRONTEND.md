# SEALMit - Frontend Detailed Design

## 1. Overview

The SEALMit frontend is a modern **React 19** single-page application (SPA) built with **Vite** for fast development and optimized production builds. The application provides an intuitive interface for managing engineering projects, requirements, risks, and verification activities.

---

## 2. Technology Stack

### 2.1 Core Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | ^19.2.0 | UI framework with component-based architecture |
| **React Router** | ^7.9.6 | Client-side routing and navigation |
| **Vite** | ^7.2.4 | Build tool, dev server, and bundler |
| **ESLint** | ^9.39.1 | Code linting and quality checks |

### 2.2 Build Configuration

**Vite Configuration** (`vite.config.js`):
- Development server on port 5173
- Hot Module Replacement (HMR) for instant updates
- Production build optimization
- React Fast Refresh for component state preservation

---

## 3. Application Structure

### 3.1 Directory Layout

```
frontend/
├── src/
│   ├── core/                # App root, styles, router
│   │   ├── App.jsx          # Root component with routing
│   │   ├── App.css          # Global app styles
│   │   └── index.css        # Global CSS and design system
│   ├── components/          # Reusable components
│   │   ├── layout/          # Layout components
│   │   │   ├── Layout.jsx   # Main layout wrapper
│   │   │   └── Layout.css
│   │   └── ai/              # AI assistant components
│   │       ├── Assistant.jsx # AI assistant chat
│   │       └── Assistant.css
│   ├── pages/               # Page components
│   │   ├── dashboard/       # Dashboard & project list
│   │   │   ├── ProjectList.jsx
│   │   │   ├── ProjectList.css
│   │   │   ├── ProjectDashboard.jsx
│   │   │   └── ProjectDashboard.css
│   │   ├── requirements/    # Requirements management
│   │   │   ├── RequirementsView.jsx
│   │   │   └── RequirementsView.css
│   │   ├── risks/           # Risk management
│   │   │   ├── RiskView.jsx
│   │   │   └── RiskView.css
│   │   ├── verification/    # Verification activities
│   │   │   ├── VerificationView.jsx
│   │   │   └── VerificationView.css
│   │   └── settings/        # Project settings
│   │       ├── ProjectSettings.jsx
│   │       └── ProjectSettings.css
│   ├── components/common/   # Reusable common components
│   │   ├── TracePicker.jsx  # Artifact selection and linking
│   │   ├── TracePicker.css
│   │   ├── FormModal.jsx    # Standardized form modal wrapper
│   │   └── FormModal.css
│   ├── tests/               # Integration tests
│   └── main.jsx             # Application entry point
├── public/                  # Static assets
├── dist/                    # Production build output
├── package.json             # Dependencies and scripts
├── vite.config.js           # Vite configuration
└── eslint.config.js         # ESLint configuration
```

### 3.2 Component Hierarchy

```
App (Router - src/core/App.jsx)
└── Layout (src/components/layout/Layout.jsx)
    ├── Header
    │   └── Logo (Link to /)
    ├── Main Content (Outlet)
    │   ├── ProjectList (/, src/pages/dashboard/ProjectList.jsx)
    │   └── ProjectDashboard (/project/:projectName/*, src/pages/dashboard/ProjectDashboard.jsx)
    │       ├── RequirementsView (src/pages/requirements/RequirementsView.jsx)
    │       ├── RiskView (src/pages/risks/RiskView.jsx)
    │       ├── VerificationView (src/pages/verification/VerificationView.jsx)
    │       └── ProjectSettings (src/pages/settings/ProjectSettings.jsx)
    └── Assistant (Floating, src/components/ai/Assistant.jsx)
```

---

## 4. Routing

### 4.1 Route Configuration

**File**: `src/core/App.jsx`

```jsx
<Router>
  <Routes>
    <Route path="/" element={<Layout />}>
      <Route index element={<ProjectList />} />
      <Route path="project/:projectName/*" element={<ProjectDashboard />} />
    </Route>
  </Routes>
</Router>
```

### 4.2 Route Descriptions

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | ProjectList | Home page with project list and creation form |
| `/project/:projectName/*` | ProjectDashboard | Project-specific dashboard with tabs |

**Nested Routing**: ProjectDashboard uses internal tab-based navigation (not URL-based).

---

## 5. Component Details

### 5.1 Layout Component

**File**: `src/components/layout/Layout.jsx`

**Purpose**: Application shell providing maximum screen space by removing the fixed header and replacing it with floating interface elements.

**Structure**:
```jsx
function Layout() {
  const [showProfileMenu, setShowProfileMenu] = React.useState(false);
  
  return (
    <div className="app-container">
      <div className="user-profile-floating">
          {/* Floating User Icon & Dropdown Menu */}
          {/* Top-left position to maximize center space */}
      </div>
      <main className="app-content">
        <Outlet />  {/* Content starts from the very top */}
      </main>
      <Assistant />
    </div>
  );
}
```

**Key Features**:
- **Floating User Menu**: Fixed in the top-left corner. Provides access to "Change Project".
- **Maximized Space**: No fixed header bar; content utilizes 100% of the vertical space.
- **Outlet**: React Router outlet for child routes.
- **Assistant**: Floating AI chat interface in the bottom-right.

**Styling**: Floating elements use `position: fixed` with high z-index to stay above main content.

---

### 5.2 ProjectList Component

**File**: `src/pages/dashboard/ProjectList.jsx`

**Purpose**: Display all projects and provide project creation form.

**State**:
```jsx
const [projects, setProjects] = useState([]);      // Array of project names
const [newProjectName, setNewProjectName] = useState('');  // Form input
```

**API Integration**:
```jsx
// Fetch projects on mount
useEffect(() => {
  fetch('http://localhost:8000/api/projects/')
    .then(res => res.json())
    .then(data => setProjects(data))
    .catch(err => console.error('Error fetching projects:', err));
}, []);

// Create new project
const handleCreateProject = async (e) => {
  e.preventDefault();
  const res = await fetch('http://localhost:8000/api/projects/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      name: newProjectName, 
      groupings: [
        { name: 'User', level: 1 },
        { name: 'System', level: 2 }
      ]
    })
  });
  if (res.ok) {
    navigate(`/project/${newProjectName}`);
  }
};
```

**UI Elements**:
- **Title**: "Projects" heading
- **Create Form**: Input field and submit button
- **Project Grid**: Cards for each project (clickable links)

**Navigation**: Clicking a project card navigates to `/project/{projectName}`.

**Styling**: Grid layout for project cards, form styling.

---

### 5.3 ProjectDashboard Component

**File**: `src/pages/dashboard/ProjectDashboard.jsx`

**Purpose**: Project overview with sidebar navigation including expandable requirements tree.

**State**:
```jsx
const [projectData, setProjectData] = useState(null);
const [requirementsExpanded, setRequirementsExpanded] = useState(true);
```

**API Integration**:
```jsx
// Fetch project data on mount or when projectName changes
useEffect(() => {
  fetch(`http://localhost:8000/api/projects/${projectName}`)
    .then(res => res.json())
    .then(data => setProjectData(data))
    .catch(err => console.error('Error fetching project:', err));
}, [projectName]);
```

**Sidebar Navigation**:
- **Overview**: Link to project root
- **Requirements Tree**: Expandable section listing all requirement groupings
- **Risk Management**: Link to Risk view
- **Verification**: Link to Verification view
- **Settings**: Link to Project Settings

**Structure**:
```jsx
<div className="dashboard-container">
    <aside className="dashboard-sidebar">
        {/* Navigation Links */}
    </aside>
    <main className="dashboard-content">
        <Routes>
             {/* Child Routes */}
        </Routes>
    </main>
</div>
```

**Styling**: Sidebar layout with main content area.

#### 5.4.1 TracePicker
Reusable component for selecting and linking artifacts.
- **File**: `src/components/common/TracePicker.jsx`
- **Props**: `selectedArtifacts`, `onSelect`, `artifactType`
- **Styles**: `src/components/common/TracePicker.css`


#### 5.4.2 Modal
Reusable modal component for generic dialogs.
- **File**: `src/components/common/Modal.jsx`
- **Props**: `title`, `onClose`, `children`, `footer`
- **Styles**: `src/components/common/Modal.css`

#### 5.4.3 FormModal
Reusable standardized wrapper for modal forms, built on top of `Modal`.
- **File**: `src/components/common/FormModal.jsx`
- **Purpose**: Standardization of form layouts, dirty state checking, and "Unsaved Changes" protection.
- **Features**: 
  - Standardized "Save" and "Cancel" buttons in footer.
  - Integration with React Router `useBlocker` to prevent accidental navigation when dirty.
  - "Unsaved Changes" confirmation dialog.
  - Support for custom footers (e.g., for Wizards).
- **Props**: `title`, `onClose`, `onSave`, `isDirty`, `submitLabel`, `customFooter`, `formId`.


### 5.5 RequirementsView Component

**File**: `src/pages/requirements/RequirementsView.jsx`

**Purpose**: Displays and manages requirements for a specific level, organizing them into a hierarchical tree.

**Components**:
- `RequirementFormModal`: Centralized modal for creation and editing.
- `RequirementTreeNode`: Recursive component for rendering the tree.

**Logic**:
- Fetches project data and settings from the backend.
- Filters artifacts by level and builds a visual tree based on `parent_ids`.
- Manages selected requirement state and modal visibility.

**Styling**: Uses `RequirementsView.css` for tree layout and node styling.

---

### 5.5 RequirementFormModal Component

**File**: `src/pages/requirements/RequirementFormModal.jsx`

**Purpose**: A unified modal dialog for creating and editing requirements across all levels.

**Features**:
- **Unsaved Changes Protection**: Uses `useBlocker` and `beforeunload` events to prevent data loss.
- **Collapsible Notes**: Features a "(+ Add Notes)" button to reveal a textarea for the `description` attribute, keeping the UI clean.
- **Dynamic Hierarchy**: Filters parent selection dropdown based on the project's requirement level configuration.
- **Parent Selection**: Uses a **searchable popup menu** triggered by an "Add" button, allowing users to filter and select parents from a large list. Selected parents are displayed as styled chips.
- **Field Order**: Optimized for workflow (Title, Level/Category, Parents, Justification, and finally Notes).

**Logic**:
- Validates parent relationships based on project settings (e.g., single parent enforcement).
- Detects "dirty" state by comparing current input against initial artifact values.
- Communicates with `RequirementsView` via `onSave` and `onCancel` callbacks.

**Key Features**:
- **Tree View**: Hierarchical display of requirements
- **CRUD Operations**: Create, Read, Update, Delete
- **Delete with Confirmation**: "Are you sure?" dialog before deletion
- **Traceability**: Display parent/child relationships
- **Risk Mitigation**: TracePicker for linking requirements to risks (Hazards/Causes)

**UI Elements**:
- **Requirements Tree**: Recursive `RequirementTreeNode` components
- **Buttons**: Edit (Pen), Delete (Trash Can)
- **Forms**: Add/Edit Requirement modal/form with TracePicker
- **TracePicker**: Chips-based selection for linked artifacts

**Styling**: Single-column layout (sidebar moved to Dashboard).

---

### 5.6 RiskView Component

**File**: `src/pages/risks/RiskView.jsx`

**Purpose**: Display and manage risk hazards and causes.

**State**:
```jsx
const [hazards, setHazards] = useState([]);
const [causes, setCauses] = useState([]);
const [showCreateHazard, setShowCreateHazard] = useState(false);
const [showCreateCause, setShowCreateCause] = useState(false);
```

**Data Processing**:
```jsx
useEffect(() => {
  if (projectData?.artifacts) {
    const h = Object.values(projectData.artifacts)
      .filter(a => a.type === 'risk_hazard');
    const c = Object.values(projectData.artifacts)
      .filter(a => a.type === 'risk_cause');
    setHazards(h);
    setCauses(c);
  }
}, [projectData]);
```

**Create Hazard/Cause**: Similar pattern to RequirementsView.

**UI Elements**:
- **Hazards Section**: List of risk hazards with severity
- **Causes Section**: List of risk causes with probability
- **Create Forms**: Separate forms for hazards and causes
- **Trace Display**: Show CAUSES traces linking causes to hazards

**State**:
```jsx
const [activeTab, setActiveTab] = useState('matrix'); // 'matrix', 'hazards', 'causes', 'harms'
const [hazards, setHazards] = useState([]); // Computed from artifacts
const [causes, setCauses] = useState([]);   // Computed from artifacts
const [harms, setHarms] = useState([]);     // Computed from artifacts
```

**UI Elements**:
- **Matrix Tab (CMT)**: Combined Mitigation Table. Displays Cause (P1), Hazardous Situation (P2), Effect / Harm, and linked Mitigations.
- **RiskEntryModal**: A 3-step wizard (Cause -> Hazard -> Harm) for creating fully linked risk chains in a single workflow.
- **Hazards Tab**: List view for Hazardous Situations (similar to Requirements tree).
- **Causes Tab**: List view for Causes.
- **Harms Tab**: List view for Harms (Severity, Clinical Rationale).
- **Modal Forms**: Uses `RiskFormModal` with `TracePicker` for trace management.
- **Editable IDs**: Forms include an "ID" field allowing users to define or rename the Unique ID.
- **Header Actions**: "Add" buttons are placed *before* the section title, styled as icon-only `+` buttons.
- **Modal Forms**: Uses `RiskFormModal` with `TracePicker` for trace management.
- **Fields**: Hazard Type, Severity, P2 (Probability of Harm).
- **Notes Handling**: The `description` field is used to store "Notes", and is exposed via a collapsible toggle in the UI (same pattern as Requirements).

**Styling**: Tabbed interface with grid layout for cards and table for matrix.

---

### 5.7 VerificationView Component

**File**: `src/pages/verification/VerificationView.jsx`

**Purpose**: Display and manage verification activities.

**State**:
```jsx
**State**:
```jsx
const [verifications, setVerifications] = useState([]);
const [showForm, setShowForm] = useState(false);
const [newVerification, setNewVerification] = useState({
  // ... fields including trace_ids
});
```
const [newVerification, setNewVerification] = useState({
  title: '',
  description: '',
  method: 'test',
  procedure: '',
  setup: '',
  passed: false
});
```

**Data Processing**:
```jsx
useEffect(() => {
  if (projectData?.artifacts) {
    const vers = Object.values(projectData.artifacts)
      .filter(a => a.type === 'verification_activity');
    setVerifications(vers);
  }
}, [projectData]);
```

**UI Elements**:
- **Verification List**: Cards for each verification activity
- **Method Badge**: Visual indicator for TEST/ANALYSIS/REVIEW
- **Pass/Fail Status**: Derived from latest Verification Result.
- **Create Form**: Fields for all verification properties + TracePicker for Requirements.
- **Trace Display**: Show VERIFIES traces to requirements

**Styling**: Card-based layout with status colors.

---

### 5.8 Assistant Component

**File**: `src/components/ai/Assistant.jsx`

**Purpose**: Floating AI chat interface for user assistance.

**State**:
```jsx
const [isOpen, setIsOpen] = useState(false);
const [messages, setMessages] = useState([]);
const [input, setInput] = useState('');
```

**Chat Functionality**:
```jsx
const handleSendMessage = async () => {
  const userMessage = { role: 'user', content: input };
  setMessages([...messages, userMessage]);
  
  const res = await fetch('http://localhost:8000/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: input,
      history: messages
    })
  });
  
  const data = await res.json();
  const assistantMessage = { role: 'assistant', content: data.response };
  setMessages([...messages, userMessage, assistantMessage]);
  setInput('');
};
```

**UI Elements**:
- **Toggle Button**: Floating button in bottom-right corner
- **Chat Window**: Expandable panel with message history
- **Message List**: Scrollable conversation history
- **Input Field**: Text input with send button

**Styling**: Fixed position, z-index for overlay, chat bubble styling.

---

## 6. State Management

### 6.1 Component State

**Pattern**: Each component manages its own state using `useState`.

**No Global State**: Currently no Redux or Context API (simple enough without).

**State Lifting**: ProjectDashboard fetches project data and passes to child views.

### 6.2 API Communication Pattern

**Fetch Pattern**:
```jsx
// GET request
fetch('http://localhost:8000/api/...')
  .then(res => res.json())
  .then(data => setState(data))
  .catch(err => console.error(err));

// POST request
fetch('http://localhost:8000/api/...', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload)
})
  .then(res => res.json())
  .then(data => handleSuccess(data))
  .catch(err => console.error(err));
```

**Error Handling**: Basic console logging (future: user-facing error messages).

**Loading States**: Future enhancement (currently no loading indicators).

---

## 7. Styling Strategy

### 7.1 CSS Architecture

**Approach**: Component-scoped CSS files (not CSS modules, just naming convention).

**File Pattern**: `ComponentName.jsx` + `ComponentName.css`

**Global Styles**: `index.css` contains design system tokens and resets.

### 7.2 Design System (`index.css`)

**CSS Variables**:
```css
:root {
  /* Colors */
  --primary-color: #4a90e2;
  --secondary-color: #50c878;
  --danger-color: #e74c3c;
  --background: #f5f7fa;
  --surface: #ffffff;
  --text-primary: #2c3e50;
  --text-secondary: #7f8c8d;
  
  /* Spacing */
  --spacing-xs: 0.25rem;
  --spacing-sm: 0.5rem;
  --spacing-md: 1rem;
  --spacing-lg: 1.5rem;
  --spacing-xl: 2rem;
  
  /* Typography */
  --font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-size-sm: 0.875rem;
  --font-size-base: 1rem;
  --font-size-lg: 1.25rem;
  --font-size-xl: 1.5rem;
  
  /* Borders */
  --border-radius: 8px;
  --border-color: #e1e8ed;
}
```

**Usage**: Components reference CSS variables for consistency.

### 7.3 Responsive Design

**Breakpoints**:
- Mobile: < 768px
- Tablet: 768px - 1024px
- Desktop: > 1024px

**Approach**: Mobile-first with media queries for larger screens.

---

## 8. Build and Development

### 8.1 Development Workflow

**Start Dev Server**:
```bash
cd frontend
npm install
npm run dev
```

**Dev Server**: Runs on `http://localhost:5173` with HMR.

**API Proxy**: Frontend makes requests to `http://localhost:8000` (backend must be running).

### 8.2 Production Build

**Build Command**:
```bash
npm run build
```

**Output**: `dist/` directory with optimized static files.

**Optimization**:
- Minification
- Tree shaking
- Code splitting
- Asset optimization

### 8.3 Linting

**Run ESLint**:
```bash
npm run lint
```

**Configuration**: `eslint.config.js` with React and hooks rules.

---

## 9. Component Communication

### 9.1 Props Flow

```
ProjectDashboard
  ↓ (projectData, projectName)
RequirementsView / RiskView / VerificationView
```

**Pattern**: Parent fetches data, children display and mutate.

### 9.2 Event Handling

**Pattern**: Child components handle their own form submissions and API calls.

**Refresh Strategy**: After mutations, components can:
1. Refetch project data from parent
2. Optimistically update local state
3. Navigate to trigger re-render

**Future**: Implement proper state management or React Query for caching.

---

## 10. Future Enhancements

### 10.1 Planned Features

- **Loading States**: Skeleton screens and spinners
- **Error Boundaries**: Graceful error handling
- **Toast Notifications**: User feedback for actions
- **Confirmation Dialogs**: For destructive actions
- **Search and Filter**: Advanced artifact filtering
- **Drag and Drop**: Reorder requirements, create traces visually
- **Dark Mode**: Theme toggle
- **Accessibility**: ARIA labels, keyboard navigation

### 10.2 Performance Optimizations

- **React.memo**: Memoize expensive components
- **useMemo/useCallback**: Optimize re-renders
- **Virtualization**: For large lists (react-window)
- **Code Splitting**: Lazy load routes
- **Service Worker**: Offline support

### 10.3 State Management

**Consider**:
- **React Query**: For API caching and synchronization
- **Zustand**: Lightweight global state
- **Context API**: For theme, user preferences

---

## 11. Testing Strategy

### 11.1 Current Status

No automated tests currently implemented.

### 11.2 Planned Testing

**Unit Tests** (Vitest + React Testing Library):
- Component rendering
- User interactions
- Form validation

**Integration Tests**:
- API integration
- Routing
- Multi-component workflows

**E2E Tests** (Playwright):
- Complete user workflows
- Cross-browser testing

---

## 12. Accessibility

### 12.1 Current Implementation

- Semantic HTML elements
- Keyboard navigation (browser default)

### 12.2 Future Improvements

- ARIA labels for all interactive elements
- Focus management for modals and forms
- Screen reader testing
- Color contrast compliance (WCAG AA)
- Keyboard shortcuts for common actions

---

## 13. Browser Compatibility

**Target Browsers**:
- Chrome/Edge (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)

**Polyfills**: Vite handles modern JavaScript transpilation.

---

## 14. Development Guidelines

### 14.1 Component Creation

**Template**:
```jsx
import React, { useState, useEffect } from 'react';
import './ComponentName.css';

function ComponentName({ prop1, prop2 }) {
  const [state, setState] = useState(initialValue);
  
  useEffect(() => {
    // Side effects
  }, [dependencies]);
  
  const handleAction = () => {
    // Event handler
  };
  
  return (
    <div className="component-name">
      {/* JSX */}
    </div>
  );
}

export default ComponentName;
```

### 14.2 Naming Conventions

- **Components**: PascalCase (e.g., `ProjectList`)
- **Files**: PascalCase for components (e.g., `ProjectList.jsx`)
- **CSS Classes**: kebab-case (e.g., `project-list-container`)
- **Functions**: camelCase (e.g., `handleCreateProject`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `API_BASE_URL`)

### 14.3 Code Style

- **Indentation**: 2 spaces
- **Quotes**: Single quotes for JSX attributes, strings
- **Semicolons**: Required
- **Arrow Functions**: Preferred for event handlers
- **Destructuring**: Use for props and state

---

## 14. Implementation Status

### 14.1 ✅ Fully Implemented (Core Components)

The following components are **fully implemented** and align with REQUIREMENTS.md core requirements:

#### Layout & Navigation
- ✅ Layout component with header and outlet
- ✅ Logo with home link
- ✅ React Router setup with nested routes
- **Requirements**: FR-UI-001, FR-UI-002, FR-UI-003

#### ProjectList Component
- ✅ Project listing from API
- ✅ Project creation form
- ✅ Navigation to project dashboard
- ✅ Grid layout for projects
- **Requirements**: FR-PM-001, FR-PM-002, FR-PM-004

#### ProjectDashboard Component
- ✅ Tab-based navigation
- ✅ Project data fetching
- ✅ Tab switching (Requirements, Risks, Verification)
- ✅ Props passing to child views
- **Requirements**: FR-PM-005, FR-UI-003, FR-UI-004

#### RequirementsView Component
- ✅ Requirements listing
- ✅ Hierarchical display (parent-child)
- ✅ Create requirement form
- ✅ Level selection
- **API integration (create, list)**:
- **Requirements**: FR-REQ-001 through FR-REQ-008, FR-UI-004, FR-UI-005

#### TraceabilitySection Component
- ✅ Reusable component for linking artifacts
- ✅ Support for multiple trace types (Mitigates, Verifies, etc.)
- ✅ Integration into Requirement details and Risk details
- **Requirements**: FR-TRC-001 through FR-TRC-005

#### RiskView Component
- ✅ Tabbed Interface: Matrix, Hazards, Causes, Harms
- ✅ Combined Mitigation Table (CMT) Logic
- ✅ Hazards listing and management
- ✅ Causes listing and management
- ✅ Harms listing and management (Severity, Clinical Rationale)
- ✅ Editable Unique IDs for all risk artifacts
- **Requirements**: FR-RISK-001 through FR-RISK-014, FR-ART-001
- ✅ Causes listing and management
- ✅ Hazard Type and Notes fields
- ✅ TracePicker integration for links
- **Requirements**: FR-RISK-001 through FR-RISK-012, FR-UI-004, FR-UI-005

#### RiskDetailsModal Component
- ✅ Modal for viewing Hazard/Cause details
- ✅ Traceability section for linking risks
- ✅ API integration for adding traces
- **Requirements**: FR-RISK-008 through FR-RISK-011, FR-TRC-005

#### VerificationView Component
- ✅ Verification Plan (Activities) listing
- ✅ Activity details (Method, Procedure, Setup, Configuration)
- ✅ Results history (list of VerificationResult artifacts linked to selected Activity)
- ✅ Create/Edit/Run Activity forms
- **Traceability**:
    - **VERIFIES**: Link Activity -> Requirement
    - **EXECUTES**: Auto-link Result -> Activity on creation
- **Requirements**: FR-VER-001 through FR-VER-015, FR-UI-004, FR-UI-005

#### ProjectSettings Component
- ✅ Traceability Rules (Single Parent, Orphan Prevention)
- ✅ Requirement Levels Management
- ✅ Artifact Categories Management
- ✅ Hazard Types Management
- **Requirements**: FR-ADM-001, FR-RISK-002
- **Requirements**: FR-AI-001, FR-AI-002 (partial), FR-AI-005

### 14.2 ⏳ Planned (Advanced Features)

The following features are **documented in REQUIREMENTS.md and ARCHITECTURE.md** but **not yet implemented**:

#### ConflictResolutionView Component
- ❌ Side-by-side diff view
- ❌ Merge conflict resolution UI
- ❌ Accept theirs/ours/manual merge options
- ❌ Conflict highlighting
- ❌ Three-way merge visualization
- **Requirements**: FR-COLLAB-007, FR-COLLAB-008
- **Documentation**: ARCHITECTURE.md Section 9.2

#### ExportManager Component
- ❌ Template editor with syntax highlighting
- ❌ Export preview (Markdown rendering)
- ❌ Export script viewer
- ❌ Format selection (MD/CSV/XLS/PDF)
- ❌ PDF preview
- ❌ Template customization UI
- **Requirements**: FR-EXP-001 through FR-EXP-010
- **Documentation**: ARCHITECTURE.md Section 7.3
- **Dependencies** (needed):
  - `marked` - Markdown rendering
  - `monaco-editor` - Code editor
  - `pdfjs-dist` - PDF preview

#### UserManagement Component
- ❌ User list and permissions
- ❌ OAuth configuration UI
- ❌ Organization settings
- ❌ Session management UI
- ❌ Role assignment
- **Requirements**: FR-USER-001 through FR-USER-007
- **Documentation**: ARCHITECTURE.md Section 7.4

#### TaskManager Component
- ❌ Background task list
- ❌ Task status monitoring
- ❌ Progress bars
- ❌ Stop/edit/continue controls
- ❌ Task history
- **Requirements**: FR-AI-008, FR-AI-009
- **Documentation**: ARCHITECTURE.md Section 7.2

#### Auto-Save Strategy
- ❌ Debounced save on keystroke (300-500ms)
- ❌ Draft state persistence (localStorage/IndexedDB)
- ❌ Optimistic UI updates
- ❌ Conflict detection on save
- ❌ Recovery on page reload
- ❌ Auto-save indicators
- **Requirements**: FR-COLLAB-003, FR-COLLAB-004, FR-UI-013, FR-UI-014
- **Documentation**: ARCHITECTURE.md Section 9.2

#### Real-Time Collaboration
- ❌ WebSocket connection management
- ❌ Real-time draft updates from other users
- ❌ Conflict notifications
- ❌ Presence indicators
- ❌ Live editing awareness
- **Requirements**: FR-COLLAB-010 (future)
- **Documentation**: ARCHITECTURE.md Section 9.2

#### Enhanced AI Features
- ❌ Task management UI in assistant
- ❌ File upload interface
- ❌ Progress tracking for long tasks
- ❌ Stop/edit/continue buttons
- ❌ Code-aware responses display
- ❌ RAG context visualization
- **Requirements**: FR-AI-006 through FR-AI-019
- **Documentation**: ARCHITECTURE.md Section 7.2

#### Advanced UI Features
- ❌ Tooltips for all interactive elements
- ❌ Integrated help panels
- ❌ Loading states and skeletons
- ❌ Error boundaries
- ❌ Toast notifications
- ❌ Confirmation dialogs
- ❌ Search and filter
- ❌ Drag and drop
- **Requirements**: FR-UI-006, FR-UI-011, FR-UI-012
- **Documentation**: Section 10.1

### 14.3 Implementation Roadmap

**Phase 1: Core Features** ✅ **COMPLETE**
- All basic components
- Project and artifact management
- Basic AI assistant
- Tab-based navigation

**Phase 2: Auto-Save & Draft State** (Planned)
- localStorage/IndexedDB persistence
- Debounced auto-save
- Draft recovery on reload
- **Effort**: 1 week

**Phase 3: Multi-User UI** (Planned)
- ConflictResolutionView
- Conflict notifications
- Resync button
- **Effort**: 1-2 weeks

**Phase 4: Export UI** (Planned)
- ExportManager component
- Template editor
- Preview functionality
- **Effort**: 1-2 weeks

**Phase 5: Advanced AI UI** (Planned)
- TaskManager component
- Enhanced assistant
- File upload interface
- **Effort**: 1 week

**Phase 6: User Management UI** (Planned)
- UserManagement component
- OAuth login flow
- Session display
- **Effort**: 1 week

### 14.4 Code Alignment Notes

**Current Implementation**:
- Clean component structure
- Proper React patterns (hooks, props)
- Responsive design basics
- API integration working

**Future Work**:
- Add requirement ID comments in components
- Implement proper error handling
- Add loading states
- Add tooltips and help text
- Implement auto-save
- Add comprehensive tests

---

## 15. Future Enhancements

See **Section 14.2** for detailed list of planned features.

**Priority Recommendations**:
1. **Auto-save draft state** - Critical for data safety, high user value
2. **Loading states & error handling** - Better UX, medium effort
3. **Tooltips and help** - Improves usability, low effort
4. **Export UI** - High user value, medium effort

---

## 16. Development Guidelines

### 16.1 Component Creation

**Template**:
```jsx
import React, { useState, useEffect } from 'react';
import './ComponentName.css';

function ComponentName({ prop1, prop2 }) {
  const [state, setState] = useState(initialValue);
  
  useEffect(() => {
    // Side effects
  }, [dependencies]);
  
  const handleAction = () => {
    // Event handler
  };
  
  return (
    <div className="component-name">
      {/* JSX */}
    </div>
  );
}

export default ComponentName;
```

### 16.2 Naming Conventions

- **Components**: PascalCase (e.g., `ProjectList`)
- **Files**: PascalCase for components (e.g., `ProjectList.jsx`)
- **CSS Classes**: kebab-case (e.g., `project-list-container`)
- **Functions**: camelCase (e.g., `handleCreateProject`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `API_BASE_URL`)

### 16.3 Code Style

- **Indentation**: 2 spaces
- **Quotes**: Single quotes for JSX attributes, strings
- **Semicolons**: Required
- **Arrow Functions**: Preferred for event handlers
- **Destructuring**: Use for props and state

---

## 17. References

- [React Documentation](https://react.dev/)
- [React Router Documentation](https://reactrouter.com/)
- [Vite Documentation](https://vite.dev/)
- [ESLint React Plugin](https://github.com/jsx-eslint/eslint-plugin-react)
- [REQUIREMENTS.md](REQUIREMENTS.md) - System requirements
- [ARCHITECTURE.md](ARCHITECTURE.md) - System architecture
