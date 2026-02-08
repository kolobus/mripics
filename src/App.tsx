import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Landing } from './components/Landing';
import { Loading } from './components/Loading';
import { ErrorBoundary } from './components/ErrorBoundary';

// Lazy load heavy components (Cornerstone3D is ~2MB)
const Viewer = lazy(() => import('./components/Viewer').then(m => ({ default: m.Viewer })));
const Share = lazy(() => import('./components/Share').then(m => ({ default: m.Share })));
const SharedViewer = lazy(() => import('./components/SharedViewer').then(m => ({ default: m.SharedViewer })));
const DeleteStudy = lazy(() => import('./components/DeleteStudy').then(m => ({ default: m.DeleteStudy })));
const Privacy = lazy(() => import('./components/Privacy').then(m => ({ default: m.Privacy })));
const FAQ = lazy(() => import('./components/FAQ').then(m => ({ default: m.FAQ })));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/view" element={<ErrorBoundary><Viewer /></ErrorBoundary>} />
          <Route path="/share" element={<Share />} />
          <Route path="/s/:studyId" element={<SharedViewer />} />
          <Route path="/s/:studyId/delete" element={<DeleteStudy />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/faq" element={<FAQ />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
