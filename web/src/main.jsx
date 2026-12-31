import { StrictMode, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';

import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-600.css';
import './index.css';

import { LangProvider } from './lib/lang.jsx';
import { SessionProvider, useSession } from './lib/session.jsx';
import { ToastProvider } from './components/ui.jsx';
import { Layout, PageSpinner } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import { BlogList, PostPage } from './pages/Blog.jsx';
import Conversations from './pages/Conversations.jsx';
import Links from './pages/Links.jsx';
import Members from './pages/Members.jsx';
import { Apply, VerifyEmail } from './pages/Apply.jsx';
import { Login, Forgot, Reset, Signup } from './pages/Auth.jsx';
import NotFound from './pages/NotFound.jsx';

// Member and admin screens load on demand, keeping the public pages light.
const Space = lazy(() => import('./pages/Space.jsx'));
const Quiz = lazy(() => import('./pages/Quiz.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const Applications = lazy(() => import('./pages/admin/Applications.jsx'));
const MembersAdmin = lazy(() => import('./pages/admin/MembersAdmin.jsx'));
const Questions = lazy(() => import('./pages/admin/Questions.jsx'));
const SettingsAdmin = lazy(() => import('./pages/admin/SettingsAdmin.jsx'));
const PostsAdmin = lazy(() => import('./pages/admin/PostsAdmin.jsx'));
const PostEditor = lazy(() => import('./pages/admin/PostEditor.jsx'));
const LinksAdmin = lazy(() => import('./pages/admin/LinksAdmin.jsx'));
const Wiki = lazy(() => import('./pages/Wiki.jsx'));
const WikiAdmin = lazy(() => import('./pages/admin/WikiAdmin.jsx'));
const WikiEditor = lazy(() => import('./pages/admin/WikiEditor.jsx'));
const Memes = lazy(() => import('./pages/Memes.jsx'));
const Start = lazy(() => import('./pages/Start.jsx'));
const Civilisation = lazy(() => import('./pages/Civilisation.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const LibraryAdmin = lazy(() => import('./pages/admin/LibraryAdmin.jsx'));
const BackupsAdmin = lazy(() => import('./pages/admin/BackupsAdmin.jsx'));
const MemesAdmin = lazy(() => import('./pages/admin/MemesAdmin.jsx'));
const FlowsAdmin = lazy(() => import('./pages/admin/FlowsAdmin.jsx'));
const FlowEditor = lazy(() => import('./pages/admin/FlowEditor.jsx'));

function RequireUser() {
  const { user, loading } = useSession();
  const location = useLocation();
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <LangProvider><SessionProvider>
        <ToastProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="commencer" element={<Start />} />
              <Route path="civilisation" element={<Civilisation />} />
              <Route path="conversations" element={<Conversations />} />
              <Route path="librairie" element={<Library />} />
              <Route path="blog" element={<BlogList />} />
              <Route path="blog/:slug" element={<PostPage />} />
              <Route path="liens" element={<Links key="liens" section="liens" />} />
              <Route path="boutique" element={<Links key="boutique" section="boutique" />} />
              {/* The English versions of the pages above: the list is in lib/lang.jsx */}
              <Route path="en">
                <Route index element={<Home />} />
                <Route path="commencer" element={<Start />} />
                <Route path="civilisation" element={<Civilisation />} />
                <Route path="conversations" element={<Conversations />} />
                <Route path="librairie" element={<Library />} />
                <Route path="blog" element={<BlogList />} />
                <Route path="blog/:slug" element={<PostPage />} />
                <Route path="memes" element={<Memes />} />
                <Route path="liens" element={<Links key="liens" section="liens" />} />
                <Route path="boutique" element={<Links key="boutique" section="boutique" />} />
              </Route>
              <Route path="wiki" element={<Wiki />} />
              <Route path="wiki/:slug" element={<Wiki />} />
              <Route path="memes" element={<Memes />} />
              <Route path="membres" element={<Members />} />
              <Route path="adherer" element={<Apply />} />
              <Route path="contact" element={<Contact />} />
              <Route path="candidature/verifier/:token" element={<VerifyEmail />} />
              <Route path="inscription/:token" element={<Signup />} />
              <Route path="connexion" element={<Login />} />
              <Route path="mot-de-passe-oublie" element={<Forgot />} />
              <Route path="reinitialiser/:token" element={<Reset />} />
              <Route element={<RequireUser />}>
                <Route path="espace" element={<Space />} />
                <Route path="questionnaire" element={<Quiz />} />
                <Route path="profil" element={<Profile />} />
                <Route path="gestion" element={<AdminLayout />}>
                  <Route path="candidatures" element={<Applications />} />
                  <Route path="membres" element={<MembersAdmin />} />
                  <Route path="questions" element={<Questions />} />
                  <Route path="parametres" element={<SettingsAdmin />} />
                  <Route path="articles" element={<PostsAdmin />} />
                  <Route path="articles/nouveau" element={<PostEditor />} />
                  <Route path="articles/:id" element={<PostEditor />} />
                  <Route path="librairie" element={<LibraryAdmin />} />
                  <Route path="liens" element={<LinksAdmin key="liens" section="liens" />} />
                  <Route path="boutique" element={<LinksAdmin key="boutique" section="boutique" />} />
                  <Route path="wiki" element={<WikiAdmin />} />
                  <Route path="wiki/nouveau" element={<WikiEditor />} />
                  <Route path="wiki/:id" element={<WikiEditor />} />
                  <Route path="memes" element={<MemesAdmin />} />
                  <Route path="sauvegardes" element={<BackupsAdmin />} />
                  <Route path="conversations" element={<FlowsAdmin />} />
                  <Route path="conversations/:slug" element={<FlowEditor />} />
                </Route>
              </Route>
              {/* Addresses from the previous site */}
              <Route path="login" element={<Navigate to="/connexion" replace />} />
              <Route path="users-results" element={<Navigate to="/membres" replace />} />
              <Route path="account-creation-request" element={<Navigate to="/adherer" replace />} />
              <Route path="home-questionnaire" element={<Navigate to="/espace" replace />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ToastProvider>
      </SessionProvider></LangProvider>
    </BrowserRouter>
  </StrictMode>
);
