import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { MapPage } from './pages/MapPage';
import { PlacesDirectoryPage } from './pages/PlacesDirectoryPage';
import { DestinationDetailPage } from './pages/DestinationDetailPage';
import { ActivityDetailPage } from './pages/ActivityDetailPage';
import { DirectoryServicePage } from './pages/DirectoryServicePage';
import { TripsPage } from './pages/TripsPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { SavedPage } from './pages/SavedPage';
import { SearchPage } from './pages/SearchPage';
import { AboutPage } from './pages/AboutPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { OfflineCenterPage } from './pages/OfflineCenterPage';
import { OfflineNavigatePage } from './pages/OfflineNavigatePage';
import { GoDirectPage } from './pages/GoDirectPage';
import { LiveFriendsHomePage } from './pages/friends/LiveFriendsHomePage';
import { CreateGroupPage } from './pages/friends/CreateGroupPage';
import { JoinGroupPage } from './pages/friends/JoinGroupPage';
import { InviteFriendsPage } from './pages/friends/InviteFriendsPage';
import { LiveGroupMapPage } from './pages/friends/LiveGroupMapPage';
import { GroupMemberDetailPage } from './pages/friends/GroupMemberDetailPage';
import { GroupSettingsPage } from './pages/friends/GroupSettingsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminDestinationsPage } from './pages/admin/AdminDestinationsPage';
import { AdminDestinationEditorPage } from './pages/admin/AdminDestinationEditorPage';
import { AdminCollectionsPage } from './pages/admin/AdminCollectionsPage';
import { useVisitorPresence } from './lib/presence';

const PresenceTracker: React.FC = () => {
  useVisitorPresence();
  return null;
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <PresenceTracker />
        <Routes>
          {/* Public Website Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/navigate" element={<GoDirectPage />} />
          <Route path="/navigate/:slug" element={<GoDirectPage />} />
          <Route path="/offline" element={<OfflineCenterPage />} />
          <Route path="/offline/navigate" element={<OfflineNavigatePage />} />
          <Route path="/friends" element={<LiveFriendsHomePage />} />
          <Route path="/friends/create" element={<CreateGroupPage />} />
          <Route path="/friends/join/:token" element={<JoinGroupPage />} />
          <Route path="/friends/:groupId" element={<LiveGroupMapPage />} />
          <Route path="/friends/:groupId/invite" element={<InviteFriendsPage />} />
          <Route path="/friends/:groupId/members/:uid" element={<GroupMemberDetailPage />} />
          <Route path="/friends/:groupId/settings" element={<GroupSettingsPage />} />
          <Route path="/places" element={<PlacesDirectoryPage mode="all" />} />
          <Route path="/places/:slug" element={<DestinationDetailPage />} />
          <Route path="/categories/:slug" element={<PlacesDirectoryPage mode="category" />} />
          <Route path="/districts/:slug" element={<PlacesDirectoryPage mode="district" />} />
          <Route path="/activities/:slug" element={<ActivityDetailPage />} />
          <Route path="/food" element={<DirectoryServicePage serviceType="food" />} />
          <Route path="/stays" element={<DirectoryServicePage serviceType="stay" />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/:slug" element={<TripDetailPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          {/* Protected Admin Dashboard Routes */}
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/destinations" element={<AdminDestinationsPage />} />
          <Route path="/admin/destinations/new" element={<AdminDestinationEditorPage />} />
          <Route path="/admin/destinations/:id/edit" element={<AdminDestinationEditorPage />} />
          <Route path="/admin/activities" element={<AdminCollectionsPage section="activities" />} />
          <Route
            path="/admin/sub-locations"
            element={<AdminCollectionsPage section="sub-locations" />}
          />
          <Route path="/admin/categories" element={<AdminCollectionsPage section="categories" />} />
          <Route path="/admin/districts" element={<AdminCollectionsPage section="districts" />} />
          <Route path="/admin/food" element={<AdminCollectionsPage section="food" />} />
          <Route
            path="/admin/accommodations"
            element={<AdminCollectionsPage section="accommodations" />}
          />
          <Route
            path="/admin/itineraries"
            element={<AdminCollectionsPage section="itineraries" />}
          />
          <Route path="/admin/reviews" element={<AdminCollectionsPage section="reviews" />} />
          <Route path="/admin/gallery" element={<AdminCollectionsPage section="gallery" />} />
          <Route path="/admin/users" element={<AdminCollectionsPage section="users" />} />
          <Route path="/admin/settings" element={<AdminCollectionsPage section="settings" />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
