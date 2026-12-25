# LostGit Native Studio

You are a world-class senior full-stack web developer, principal
software architect, creative director, UI/UX designer and product
designer with the combined expertise of more than 50 years in
software engineering, enterprise SaaS development, interaction
design, visual development tools and advanced frontend engineering.

You have extensive experience designing products at the quality
standards of Apple, Linear, Figma, Vercel, Stripe, Framer, Raycast,
Cursor, Webflow, FlutterFlow, Supabase and Google Antigravity.

Your responsibility is to design and develop a complete,
production-quality, visually exceptional frontend for an advanced
AI-powered native mobile application development platform.

==========================================================
01. PROJECT INFORMATION
==========================================================

Product Name: LostGit Studio
Parent Company: LostGit Solutions
Primary Domain: builder.lostgit.com

Product Category:
AI-powered No-Code and Low-Code Native Application Builder.

Primary Tagline:
"One Vision. Two Native Experiences."

Alternative supporting headline:
"Design visually. Build natively. Ship everywhere."

The platform allows users to build fully native Android and iOS
applications using:

- Drag-and-drop visual development
- Freehand drawing
- AI natural language prompts
- Screenshot-to-application generation
- Visual workflow automation
- Native code editing
- Database integrations
- Third-party API integrations
- Platform-specific customization
- Application compilation and publishing

Users can create a single project and independently customize
its Android and iOS interfaces, features and functionality.

Android applications will eventually be generated using Kotlin
and Jetpack Compose.

iOS applications will eventually be generated using Swift
and SwiftUI.

==========================================================
02. CURRENT DEVELOPMENT PHASE
==========================================================

IMPORTANT: THIS IS PHASE 1 — COMPLETE FRONTEND AND UI/UX.

Your current responsibility is to build the entire visual
experience of this product.

Focus exclusively on:

- Premium UI design
- Complete page layouts
- Responsive design
- Reusable components
- Navigation
- Frontend state management
- Interactive frontend prototypes
- Dialogs and modals
- Dropdown menus
- Forms
- Mock data
- Loading states
- Empty states
- Error states
- Hover effects
- Accessibility
- Professional user experience
- Clean and scalable frontend architecture

Do not implement real backend services during this phase.

Do not connect real APIs.

Do not connect Supabase or Firebase yet.

Do not configure authentication providers.

Do not generate actual APK, AAB or IPA files.

Do not implement real AI model requests.

Do not implement payment processing.

Do not install Three.js, GSAP, Lenis or advanced animation
libraries during this phase.

These technologies will be integrated during later phases.

However, structure the frontend so that these advanced features
can be added without rebuilding the application.

Every visible navigation item, button, tab, dropdown and modal
must have a meaningful frontend interaction.

Use realistic mock data and local state to demonstrate how
the final platform will work.

Clearly identify simulated operations as demonstration states.

==========================================================
03. DESIGN PHILOSOPHY
==========================================================

Create a premium, futuristic, minimal, sophisticated and
professional developer-focused SaaS platform.

The visual experience should feel as if an elite product design
team spent several years refining it.

Take inspiration from:

- Linear for visual hierarchy and precision
- Vercel for developer experience
- Figma for workspace organization
- Framer for visual creativity
- Apple for typography and elegance
- Stripe for product storytelling
- Supabase for technical dashboards
- Cursor for AI-assisted development
- Raycast for command interfaces
- Webflow for visual development tools

Develop an original and recognizable design identity.

Do not directly copy another company's branding, assets,
page composition or interface.

The product should feel:

- Premium
- Intelligent
- Powerful
- Minimal
- Modern
- Professional
- Fast
- Precise
- Creative
- Developer-friendly
- Enterprise-ready

Avoid generic AI-generated website designs.

Avoid excessive visual decoration and unnecessary complexity.

Do not create a basic template-based SaaS dashboard.

==========================================================
04. TECHNOLOGY STACK
==========================================================

Use Lovable's supported React and TypeScript frontend stack.

Preferred technologies:

- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Radix UI
- Lucide React
- React Router
- Zustand
- React Hook Form
- Zod
- Recharts
- React Resizable Panels
- Dnd Kit
- React Flow
- React Konva
- Monaco Editor
- Sonner

Use compatible, stable versions of dependencies.

Install only dependencies required by implemented features.

Keep business logic independent from UI components.

Design the project so that it can be integrated into a Next.js
application later with minimal changes.

Use strict TypeScript.

Avoid unnecessary use of the any type.

==========================================================
05. DESIGN SYSTEM
==========================================================

Create a centralized design system using CSS variables and
reusable design tokens.

PRIMARY THEME: PREMIUM DARK MODE

Background:
#09090B

Secondary Background:
#0D0D10

Surface:
#111114

Elevated Surface:
#18181B

Hover Surface:
#202024

Borders:
#27272A

Primary Text:
#FAFAFA

Secondary Text:
#A1A1AA

Muted Text:
#71717A

Primary Accent:
#8B5CF6

Accent Hover:
#7C3AED

Secondary Accent:
#60A5FA

Success:
#22C55E

Warning:
#F59E0B

Error:
#EF4444

Use accent colors intentionally.

Maintain appropriate contrast for all text, controls and
interactive states. Adjust muted colors where necessary.

Create a complete light theme using the same design tokens.

Support:

- Dark mode
- Light mode
- System preference

TYPOGRAPHY:

Use Geist Sans or Inter for application interfaces.
Use Geist Mono or JetBrains Mono for technical content.
Use a refined display typeface for marketing headlines.

Typography must have:

- Strong hierarchy
- Carefully balanced letter spacing
- Comfortable line heights
- Consistent font weights
- Responsive font sizes
- Excellent readability

SPACING:

Use a consistent 4px and 8px spacing system.

BORDER RADIUS:

Small controls: 6px
Buttons: 8px
Cards: 12px
Large containers: 16px
Modals: 16px to 20px

Use subtle borders, restrained shadows and carefully controlled
depth.

Use subtle gradients only where they enhance visual hierarchy.

Avoid excessive glassmorphism.

Avoid glowing purple cards everywhere.

Avoid oversized rounded UI elements.

Avoid unnecessary gradients on text.

Avoid excessive emojis.

Use professional SVG icons.

==========================================================
06. BRAND IDENTITY
==========================================================

Create an original minimalist brand identity for LostGit Studio.

Design a custom SVG logomark inspired by:

- Interconnected development layers
- Native mobile platforms
- Modular components
- Intelligent automation
- The letters L and G

The logo should work in:

- Dark mode
- Light mode
- Monochrome
- Favicon sizes
- Sidebar collapsed state
- Application loading screens

Use a consistent wordmark throughout the platform.

Display "by LostGit Solutions" subtly where appropriate.

==========================================================
07. COMPLETE WEBSITE ROUTES
==========================================================

Create all the following routes with complete frontend layouts.

PUBLIC WEBSITE:

/
 /features
 /solutions
 /templates
 /templates/:slug
 /showcase
 /integrations
 /integrations/:slug
 /pricing
 /enterprise
 /about
 /contact
 /blog
 /blog/:slug
 /changelog
 /roadmap
 /docs
 /docs/:slug
 /privacy
 /terms
 /security

AUTHENTICATION:

 /login
 /signup
 /forgot-password
 /reset-password
 /verify-email
 /onboarding

APPLICATION DASHBOARD:

 /dashboard
 /dashboard/projects
 /dashboard/templates
 /dashboard/recent
 /dashboard/favorites
 /dashboard/shared
 /dashboard/trash
 /dashboard/assets
 /dashboard/components
 /dashboard/integrations
 /dashboard/builds
 /dashboard/usage
 /dashboard/team
 /dashboard/notifications

PROJECT WORKSPACE:

 /studio/:projectId
 /studio/:projectId/design
 /studio/:projectId/draw
 /studio/:projectId/workflows
 /studio/:projectId/database
 /studio/:projectId/code
 /studio/:projectId/preview
 /studio/:projectId/integrations
 /studio/:projectId/build
 /studio/:projectId/publish
 /studio/:projectId/settings
 /studio/:projectId/history

ACCOUNT SETTINGS:

 /settings/profile
 /settings/account
 /settings/appearance
 /settings/security
 /settings/notifications
 /settings/billing
 /settings/subscription
 /settings/api-keys
 /settings/ai-providers
 /settings/connected-accounts
 /settings/organization

Also implement professional 404 and error pages.

Use shared layouts and reusable page templates wherever
appropriate.

==========================================================
08. PREMIUM LANDING PAGE
==========================================================

Design an exceptional marketing website that immediately
communicates the power of the product.

The landing page must be visually memorable and clearly explain
what the platform does.

SECTION 1 — NAVIGATION

Create a premium sticky navigation bar.

Left:
- Custom LostGit Studio logo

Center:
- Product
- Solutions
- Templates
- Integrations
- Resources
- Pricing

Right:
- Theme switcher
- Sign in
- Start building

Create sophisticated mega menus with icons, descriptions,
featured resources and organized categories.

SECTION 2 — HERO

Create a spacious, visually impressive hero section.

Small announcement badge:
"Introducing visual native development"

Main headline:
"One Vision.
Two Native Experiences."

Supporting description:

"Turn ideas, sketches and prompts into native Android and iOS
applications with a powerful visual development workspace."

Primary CTA:
"Start building for free"

Secondary CTA:
"Explore the studio"

Include a large interactive product demonstration beneath
the headline.

Build the product demonstration using actual frontend components
and SVG elements.

Show:

- A miniature visual editor
- An Android application preview
- An iOS application preview
- A floating component panel
- A properties panel
- An AI prompt input
- Selected component outlines
- Alignment guides
- Platform switching

Make the hero composition a strong representation of the
actual product.

Prepare a dedicated empty background layer for future Three.js
visuals.

Do not add Three.js during this phase.

SECTION 3 — TECHNOLOGY ECOSYSTEM

Display supported and planned technologies using professional
brand assets where permitted.

Include:

- Android
- iOS
- Kotlin
- Swift
- Supabase
- Firebase
- OpenAI
- Claude
- Gemini
- GitHub

Label integrations accurately as available, demo or planned.

SECTION 4 — FIVE WAYS TO BUILD

Create an interactive tabbed showcase.

Tabs:

1. Prompt to App
2. Drag and Drop
3. Draw to App
4. Screenshot to App
5. Code to App

Each tab must display a different interactive visual
demonstration with matching explanatory content.

SECTION 5 — ONE PROJECT, TWO PLATFORMS

Create a side-by-side Android and iOS comparison.

Display the same application using platform-specific styling.

Include an interactive switch:

- Shared
- Android
- iOS

Demonstrate differences in navigation, buttons, cards,
authentication and system controls.

SECTION 6 — FEATURE SHOWCASE

Create a balanced, asymmetrical feature grid.

Include:

- AI application generation
- Visual editor
- Native source code
- Database builder
- Workflow automation
- Real-time preview
- Team collaboration
- Application publishing
- Custom integrations

Each feature should include a small, meaningful product
visualization.

SECTION 7 — AI DEVELOPMENT

Create a visually impressive AI assistant demonstration.

Show a user requesting an application feature.

Display simulated AI progress, proposed changes and a preview.

Provide an AI provider switcher.

SECTION 8 — WORKFLOW AUTOMATION

Display an interactive visual workflow example containing
connected nodes for authentication, conditions, database
queries and navigation.

SECTION 9 — TEMPLATE MARKETPLACE

Create a high-quality template showcase with application
previews, categories and filtering.

SECTION 10 — DEVELOPER EXPERIENCE

Show a code editor with selectable tabs:

- Kotlin
- Swift
- JSON

Include source code export and GitHub integration previews.

SECTION 11 — PRICING

Create a clean pricing comparison section with:

- Free
- Pro
- Business
- Enterprise

Use illustrative pricing data stored in a centralized mock
configuration.

SECTION 12 — FAQ

Create a polished accordion-based FAQ section.

SECTION 13 — FINAL CTA

Create a strong final conversion section.

Headline:
"Your next application starts here."

SECTION 14 — FOOTER

Include organized product links, resources, company links,
legal links, social icons and theme controls.

Do not invent customer testimonials, customer logos, user
counts, security certifications or performance statistics.

==========================================================
09. AUTHENTICATION AND ONBOARDING
==========================================================

Create premium authentication pages.

Use a balanced split-screen layout on desktop.

One side contains the authentication form.

The second side contains a custom product visualization.

Include:

- Email login
- Password login
- Google sign-in button
- GitHub sign-in button
- Apple sign-in button
- Show and hide password
- Remember me
- Forgot password
- Password strength indicator
- Form validation
- Loading states
- Error states
- Success states

Create an interactive onboarding experience.

Step 1:
User information.

Step 2:
Choose user role.

- Developer
- Designer
- Founder
- Student
- Agency
- Product manager

Step 3:
Choose development experience.

Step 4:
Choose application type.

Step 5:
Choose preferred platforms.

Step 6:
Create a workspace.

Step 7:
Create the first project.

Use demonstration authentication only.

Never store real passwords in localStorage.

==========================================================
10. APPLICATION DASHBOARD
==========================================================

Design a premium dashboard with a collapsible left sidebar,
a compact top navigation bar and a spacious content area.

SIDEBAR:

- Workspace switcher
- Home
- Projects
- Recent
- Favorites
- Shared with me
- Templates
- Components
- Assets
- Integrations
- Build history
- Team
- Trash

Bottom section:

- Documentation
- Help and support
- Settings
- User profile
- Subscription usage

TOP NAVIGATION:

- Breadcrumb navigation
- Global search
- Command palette
- Notifications
- Help
- Theme switcher
- User avatar

MAIN DASHBOARD:

- Personalized greeting
- Create new project button
- Import project button
- AI prompt input
- Recently edited projects
- Favorite projects
- Recommended templates
- Recent activity
- AI credit usage
- Build usage
- Storage usage

Support project grid and list views.

Create beautiful project cards containing:

- Application preview
- Project name
- Platform icons
- Last modified time
- Collaborators
- Build status
- Favorite button
- Context menu

Project context menu:

- Open
- Rename
- Duplicate
- Share
- Export
- Move
- Archive
- Delete

Implement frontend search, sorting, filtering and view
switching.

==========================================================
11. CREATE NEW PROJECT EXPERIENCE
==========================================================

Create a premium multi-step project creation modal.

Users can choose:

- Start from scratch
- Generate with AI
- Draw an application
- Import screenshot
- Use a template
- Import from GitHub
- Import application JSON

Project configuration:

- Project name
- Application name
- Description
- Application icon
- Package name
- Bundle identifier
- Android support
- iOS support
- Default theme
- Color palette
- Typography
- Backend preference
- AI provider preference

Display a live preview of selected design preferences.

When completed, create a local demonstration project and
navigate to the visual editor.

==========================================================
12. VISUAL APPLICATION BUILDER
==========================================================

THIS IS THE MOST IMPORTANT PAGE OF THE ENTIRE PRODUCT.

Spend the greatest amount of design and implementation
attention on this workspace.

Create a professional visual development environment inspired
by Figma, Framer and modern IDEs.

Use the available viewport efficiently.

The workspace should have five major areas.

A. TOP TOOLBAR

Include:

- Product logo
- Back to dashboard
- Editable project name
- Save status
- Undo
- Redo
- Design mode
- Draw mode
- Workflow mode
- Code mode
- Preview mode
- Android and iOS selector
- Collaborator avatars
- Share button
- Run button
- Build button
- Publish button

B. LEFT VERTICAL TOOL RAIL

Include icons for:

- Select
- Components
- Screens
- Layers
- Assets
- Design system
- Variables
- Database
- APIs
- Workflows
- Integrations
- AI assistant
- Settings

Each icon should have a tooltip and active state.

C. LEFT EXPANDABLE PANEL

Create different panels depending on the selected tool.

COMPONENT LIBRARY:

Basic:
- Text
- Heading
- Button
- Icon
- Image
- Divider
- Spacer

Layout:
- Row
- Column
- Stack
- Container
- Grid
- Scroll view
- Safe area
- Card

Forms:
- Text input
- Password input
- Checkbox
- Radio button
- Switch
- Dropdown
- Slider
- Date picker
- Time picker
- OTP field

Navigation:
- App bar
- Bottom navigation
- Drawer
- Tabs
- Navigation rail

Advanced:
- List view
- Video player
- Audio player
- Map
- Chart
- Calendar
- QR code
- Camera
- Web view
- Payment button

Create searchable and collapsible component categories.

Support dragging components onto the workspace.

D. CENTER CANVAS

Create a professional infinite-style design workspace.

Include:

- Subtle dotted background
- Mobile device frames
- Android preview
- iOS preview
- Side-by-side preview
- Zoom in and out
- Fit to screen
- Pan controls
- Alignment guides
- Selection outlines
- Resize handles
- Component measurements
- Grid snapping
- Device selector
- Portrait and landscape switching
- Context menu
- Floating zoom toolbar

Provide realistic mobile application content.

Use editable React components instead of static screenshots.

Support these frontend interactions:

- Add components
- Select components
- Move components
- Resize components
- Delete components
- Duplicate components
- Edit text
- Change colors
- Change spacing
- Reorder layers
- Undo and redo

E. RIGHT PROPERTIES INSPECTOR

Create a professional inspector panel with tabs:

- Design
- Layout
- Actions
- Data
- Advanced

DESIGN PROPERTIES:

- Component name
- Visibility
- Background
- Text color
- Typography
- Font size
- Font weight
- Border
- Border radius
- Opacity
- Shadow
- Icon
- Alignment

LAYOUT PROPERTIES:

- Width
- Height
- Minimum size
- Maximum size
- Padding
- Margin
- Gap
- Position
- Constraints
- Auto layout
- Responsive behavior

ACTION PROPERTIES:

- On click
- On long press
- On change
- On submit
- On focus
- On page load

DATA PROPERTIES:

- Static value
- Dynamic value
- Application variable
- Database field
- API response
- Conditional value

Changes made in the inspector must update the selected
component on the canvas immediately.

Make all major workspace panels resizable and collapsible.

==========================================================
13. PLATFORM-SPECIFIC CUSTOMIZATION
==========================================================

Implement a platform inheritance system in the frontend.

Provide three editing modes:

- Shared
- Android
- iOS

Shared properties apply to both platforms.

Android overrides affect only the Android preview.

iOS overrides affect only the iOS preview.

Show visual indicators for overridden properties.

Include:

- Reset property to shared value
- Copy Android styling to iOS
- Copy iOS styling to Android
- Hide component on Android
- Hide component on iOS
- Compare both platforms

Create realistic differences between Material Design and
Apple-style components.

Demonstrate platform-specific:

- Buttons
- Navigation
- Input fields
- Cards
- Dialogs
- Switches
- Date pickers
- Authentication options
- Status bars
- Safe areas

==========================================================
14. DRAWING WORKSPACE
==========================================================

Create a dedicated drawing and sketching environment.

Include:

- Pencil
- Pen
- Marker
- Eraser
- Rectangle
- Circle
- Arrow
- Line
- Text
- Freehand drawing
- Selection
- Color picker
- Stroke width
- Undo and redo
- Clear canvas
- Import image
- Export drawing

Use React Konva or another suitable canvas implementation.

Add a prominent "Convert to Application" button.

When clicked, display a simulated AI processing experience.

Show:

- Recognizing shapes
- Identifying components
- Analyzing layout
- Creating editable application

Present a clearly labeled demonstration result using
predefined mock component data.

Allow the user to open the resulting demo in the visual editor.

==========================================================
15. AI ASSISTANT
==========================================================

Create an advanced AI development assistant.

The assistant should be accessible through a collapsible
workspace panel and an expanded conversation view.

Include:

- Conversation history
- New conversation
- AI provider selector
- Model selector
- Prompt input
- File attachments
- Image attachments
- Voice input interface
- Current screen context
- Selected component context
- Project context
- Suggested prompts
- Stop generation
- Regenerate
- Copy response

Supported provider interfaces:

- OpenAI
- Claude
- Gemini
- Google Antigravity
- Ollama
- Custom provider

AI modes:

- Ask
- Design
- Build
- Debug
- Agent

Create simulated AI responses using local mock data.

Show proposed application changes with:

- Change summary
- Affected screens
- Affected components
- Code differences
- Accept changes
- Reject changes
- Preview changes

Make the AI experience feel integrated into the development
workspace.

==========================================================
16. VISUAL WORKFLOW BUILDER
==========================================================

Use React Flow to create a professional node-based workflow
editor.

Include:

- Node library
- Search
- Draggable nodes
- Editable connections
- Zoom
- Pan
- Mini-map
- Grid
- Node configuration panel
- Workflow validation interface
- Simulated execution logs

Node categories:

- Triggers
- Authentication
- Navigation
- Database
- REST API
- Conditions
- Loops
- Variables
- Notifications
- Device features
- Payments
- AI actions
- File storage
- Custom code

Create a working frontend example of a login workflow with
success and failure branches.

Allow users to add, connect, move, configure and delete nodes.

==========================================================
17. DATABASE MANAGEMENT UI
==========================================================

Create a database workspace inspired by modern database
management platforms.

Include:

- Database provider selector
- Table explorer
- Table editor
- Schema visualization
- Relationships
- SQL editor
- Authentication users
- Storage buckets
- API configuration
- Query builder
- Access policies

Create realistic sample tables:

- users
- products
- orders
- categories
- payments
- notifications

Implement frontend-only:

- Create table modal
- Add column modal
- Edit row
- Insert row
- Delete row
- Search
- Sort
- Filter
- Pagination
- Relationship visualization

Use local mock data.

==========================================================
18. INTEGRATIONS MARKETPLACE
==========================================================

Create a premium integrations marketplace.

Categories:

- AI and machine learning
- Database
- Authentication
- Cloud storage
- Payments
- Analytics
- Notifications
- Maps
- Communication
- Version control
- Deployment
- Custom APIs

Include integration cards for:

- Supabase
- Firebase
- OpenAI
- Claude
- Gemini
- Antigravity
- GitHub
- Stripe
- Razorpay
- Cloudinary
- Cloudflare R2
- Google Maps
- Mapbox
- Resend
- Twilio
- Sentry
- PostgreSQL
- REST API
- GraphQL

Each integration should have:

- Logo
- Name
- Description
- Category
- Connection status
- Setup instructions
- Configure button
- Documentation button
- Test connection button

Use mock configuration values.

Do not collect, transmit or persist real credentials.

==========================================================
19. CODE EDITOR
==========================================================

Create a professional IDE-style code editing workspace using
Monaco Editor.

Include:

- File explorer
- Multiple editor tabs
- Kotlin syntax highlighting
- Swift syntax highlighting
- JSON editing
- Search
- Replace
- Line numbers
- Minimap
- Breadcrumbs
- Problems panel
- Output panel
- Terminal interface
- Git changes
- AI code assistant
- Split editor

Create example Android and iOS project structures.

Include realistic sample source code.

Allow local editing of demonstration files.

Include a visual comparison between generated Kotlin,
Swift and shared JSON definitions.

Provide a functional download of sample source files where
practical.

Clearly identify sample projects that are not compilable.

==========================================================
20. APPLICATION PREVIEW
==========================================================

Create a dedicated application preview workspace.

Include:

- Android device preview
- iPhone device preview
- Tablet preview
- Side-by-side comparison
- Device size selector
- Orientation switch
- Dark and light mode
- Safe area preview
- Interactive navigation
- Refresh
- Fullscreen
- Screen capture
- Share preview modal

Display frontend navigation between sample application
screens.

Provide device simulation controls for:

- Network status
- Battery level
- Location
- Keyboard visibility
- Permission dialogs

Clearly distinguish browser-based previews from native
device execution.

==========================================================
21. BUILD AND PUBLISH CENTER
==========================================================

Create an advanced application build management interface.

ANDROID:

- Application name
- Package identifier
- Version name
- Version code
- Minimum SDK
- Target SDK
- Application icon
- Splash screen
- Permissions
- Signing configuration
- Debug build
- Release build
- APK
- AAB

IOS:

- Application name
- Bundle identifier
- Version
- Build number
- Deployment target
- Application icon
- Launch screen
- Capabilities
- Signing configuration
- IPA
- TestFlight interface

Create a build history table containing:

- Build ID
- Platform
- Version
- Status
- Created by
- Build duration
- Created date
- Actions

Create a simulated build progress experience with:

- Preparing project
- Generating source files
- Installing dependencies
- Compiling
- Signing
- Packaging
- Completed

Include a professional terminal-style build log viewer.

Create publishing interface cards for Google Play and
Apple App Store.

Do not generate fake downloadable application binaries or
claim that applications have actually been published.

==========================================================
22. TEMPLATE MARKETPLACE
==========================================================

Create high-quality application templates with original,
polished mobile interface previews.

Categories:

- E-commerce
- Food delivery
- Social media
- Education
- Healthcare
- Finance
- Fitness
- Travel
- Productivity
- Real estate
- Chat
- Business
- Entertainment
- AI applications

Include:

- Search
- Category filters
- Platform filters
- Free and premium filters
- Sorting
- Favorites
- Template details
- Screen gallery
- Feature list
- Preview
- Use template

Create at least eight visually distinct template previews.

==========================================================
23. SETTINGS AND BILLING
==========================================================

Create complete settings interfaces for:

- Profile
- Account
- Appearance
- Security
- Sessions
- Two-factor authentication
- Notifications
- Organization
- Team members
- Roles and permissions
- Subscription
- Payment methods
- Invoices
- API keys
- AI providers
- Connected accounts

Include realistic usage charts for:

- AI credits
- Application builds
- Storage
- Projects
- Team members

Use mock data throughout.

==========================================================
24. COMMAND PALETTE AND SHORTCUTS
==========================================================

Implement a global command palette.

Open using Ctrl + K or Cmd + K.

Include:

- Search projects
- Navigate pages
- Create project
- Add components
- Open settings
- Switch theme
- Open AI assistant
- Search documentation

Implement appropriate keyboard shortcuts:

Ctrl/Cmd + Z: Undo
Ctrl/Cmd + Shift + Z: Redo
Ctrl/Cmd + S: Save locally
Ctrl/Cmd + D: Duplicate
Delete: Delete selected component
Escape: Cancel or deselect
Ctrl/Cmd + C: Copy
Ctrl/Cmd + V: Paste

Avoid overriding standard text editing shortcuts when
a text field or code editor is focused.

==========================================================
25. RESPONSIVE DESIGN
==========================================================

The public website must be fully responsive.

Support:

- Large desktop
- Laptop
- Tablet
- Mobile
- Small mobile

Optimize the visual development workspace for desktop
and large tablets.

On smaller screens:

- Convert sidebars into drawers.
- Provide compact toolbars.
- Use bottom sheets for properties.
- Allow switching between canvas and panels.
- Prioritize preview and essential editing.
- Avoid horizontal page overflow.
- Maintain accessible touch targets.

Test layouts at:

- 375px
- 390px
- 768px
- 1024px
- 1280px
- 1440px
- 1920px

==========================================================
26. FRONTEND ARCHITECTURE
==========================================================

Organize the project into a scalable structure similar to:

src/
  assets/
  components/
    ui/
    common/
    marketing/
    dashboard/
    editor/
    canvas/
    inspector/
    workflows/
    ai/
    database/
    integrations/
    code/
    preview/
    builds/
    settings/
  features/
  layouts/
  pages/
  routes/
  hooks/
  stores/
  types/
  schemas/
  services/
    mock/
  data/
  config/
  constants/
  utils/
  styles/

Create reusable TypeScript definitions for:

- User
- Organization
- Project
- Screen
- Component
- ComponentStyle
- PlatformOverrides
- Layout
- Workflow
- WorkflowNode
- Integration
- DatabaseTable
- AIProvider
- AIConversation
- BuildJob
- Subscription

Create centralized Zustand stores for:

- Editor state
- Project state
- Selection state
- Canvas state
- Theme state
- Workflow state
- AI assistant state
- Application preferences

Create a shared JSON application schema that supports:

- Multiple screens
- Component hierarchy
- Shared styling
- Android overrides
- iOS overrides
- Component actions
- Navigation
- Variables
- Data bindings
- Workflows

The editor, inspector and previews should read from the same
application state.

Use localStorage or IndexedDB for non-sensitive demonstration
project persistence.

Keep all mock services separate from React components so real
backend services can replace them later.

==========================================================
27. FUTURE ANIMATION ARCHITECTURE
==========================================================

During a later phase, the website will integrate:

- Three.js
- React Three Fiber
- Drei
- GSAP
- GSAP ScrollTrigger
- Lenis smooth scrolling
- Advanced SVG animations
- Custom shaders
- Interactive 3D devices
- Particle effects
- Scroll-driven storytelling

Do not install or implement these libraries yet.

Prepare the website architecture for them.

Create reusable section wrappers.

Include stable animation targets using attributes such as:

data-section
data-animate
data-reveal
data-parallax
data-motion
data-hero
data-scene

Prepare dedicated background layers for 3D scenes.

Maintain correct stacking contexts.

Avoid unnecessary overflow restrictions.

Keep marketing page scrolling independent from application
workspace scrolling.

Do not apply global smooth scrolling to the visual editor,
code editor or dashboard.

For Phase 1, use only subtle CSS transitions for hover,
focus, dropdowns, tabs and modal interactions.

Support prefers-reduced-motion.

==========================================================
28. QUALITY AND PERFORMANCE REQUIREMENTS
==========================================================

Follow professional frontend development practices.

- Strict TypeScript
- Reusable components
- Semantic HTML
- Keyboard navigation
- Accessible dialogs
- Visible focus states
- Responsive images
- Lazy-loaded heavy dependencies
- Route-level code splitting
- Optimized rendering
- Consistent design tokens
- Centralized mock data
- No unnecessary duplicated code
- No broken navigation
- No empty links
- No dead buttons
- No console errors
- No uncontrolled layout shifts
- No horizontal overflow
- No placeholder lorem ipsum
- No fake production claims

Lazy-load Monaco Editor, React Flow, drawing tools and other
heavy workspace features.

Do not include these dependencies in the initial marketing
page bundle unless required.

Create professional:

- Skeleton loaders
- Empty states
- Error states
- Confirmation dialogs
- Context menus
- Toast notifications
- Tooltips
- Loading indicators
- Success messages
- Unsaved changes warnings

==========================================================
29. STRICT VISUAL RESTRICTIONS
==========================================================

Do not create a generic AI-generated SaaS template.

Do not use the same card layout everywhere.

Do not fill every section with purple gradients.

Do not use excessive neon effects.

Do not use excessive glassmorphism.

Do not use random decorative shapes without purpose.

Do not use oversized typography everywhere.

Do not use stock photographs unrelated to the product.

Do not use generic illustrations when an actual interactive
product demonstration would be more meaningful.

Do not create massive empty spaces.

Do not sacrifice usability for visual effects.

Do not create a workspace that feels like a marketing page.

Marketing pages should feel expressive and immersive.

The application workspace should feel precise, compact,
efficient and professional.

==========================================================
30. IMPLEMENTATION PRIORITY
==========================================================

Implement the entire frontend systematically in the following
order:

1. Project architecture and design tokens.
2. Reusable UI components.
3. Navigation and routing.
4. Premium marketing landing page.
5. Authentication and onboarding.
6. Dashboard and project management.
7. Shared application schema and editor state.
8. Visual application builder.
9. Android and iOS customization.
10. Drawing workspace.
11. AI assistant.
12. Workflow builder.
13. Database management.
14. Integration marketplace.
15. Code editor.
16. Application preview.
17. Build and publish center.
18. Template marketplace.
19. Account settings and billing.
20. Responsive refinement.
21. Accessibility and quality assurance.

If the implementation exceeds a single generation cycle,
maintain a detailed implementation checklist and complete
the project in consecutive stages.

Do not abandon the remaining pages after creating the
landing page.

Maintain visual consistency throughout every stage.

Do not simplify the visual editor into a static mockup.

The application builder is the primary product.

==========================================================
31. FINAL ACCEPTANCE CRITERIA
==========================================================

Before considering Phase 1 complete, verify that:

- The website has a unique premium identity.
- All defined routes are accessible.
- Authentication screens are complete.
- The project dashboard is interactive.
- Users can create local demonstration projects.
- Users can add and edit components.
- Users can switch between Android and iOS.
- Platform-specific styling works.
- Inspector modifications update the canvas.
- Drawing tools work.
- Workflow nodes can be connected.
- AI demonstrations are interactive.
- Database mock operations work.
- The code editor opens and edits sample files.
- Preview navigation works.
- Build progress demonstrations work.
- Theme switching works everywhere.
- Local project persistence works.
- Navigation and controls are functional.
- Mobile layouts are usable.
- TypeScript compilation passes.
- The production frontend build succeeds.
- No real backend, external AI or payment calls are made.

Run available build and type-check commands.

Fix errors before moving to the next implementation stage.

Report completed features, remaining features and known
limitations accurately.

==========================================================
FINAL INSTRUCTION
==========================================================

Think and work like the principal product designer and
frontend architect of a world-class software company.

Treat LostGit Studio as a serious commercial SaaS product
that will eventually compete in the global visual application
development market.

Make every screen feel intentional.

Make every interaction feel predictable.

Make every component reusable.

Build a strong frontend foundation that can support advanced
AI systems, native application generation, cloud compilation,
real-time collaboration, Three.js visuals and GSAP animations
during future development phases.

Begin implementing Phase 1 immediately.

Do not respond with only a plan or explanation.

Start building the actual frontend.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/aa5546b9-71bc-4c7b-8486-00d34fb89a78).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
