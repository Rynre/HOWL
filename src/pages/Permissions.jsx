import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import RoleAssignmentList from '@/components/permissions/RoleAssignmentList';
import CustomRolesPanel from '@/components/permissions/CustomRolesPanel';
import PageAccessPanel from '@/components/permissions/PageAccessPanel';
import { isAdminRole } from '@/lib/roles';
import { Lock } from 'lucide-react';

// Permission & Role Management is limited to Admin and Owner accounts.
export default function Permissions() {
  const { user } = useAuth();
  if (!isAdminRole(user?.role)) {
    return <Navigate to="/portal" replace />;
  }

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2">
          <Lock className="w-6 h-6 text-red-600" /> Permission &amp; Role Management
        </h1>
        <p className="text-sm text-neutral-500 mt-1">Assign roles and create custom roles with employee-level or admin-level access.</p>
      </div>

      <Tabs defaultValue="assignments">
        <TabsList className="mb-5">
          <TabsTrigger value="assignments">Role Assignments</TabsTrigger>
          <TabsTrigger value="roles">Custom Roles</TabsTrigger>
          <TabsTrigger value="access">Page Access</TabsTrigger>
        </TabsList>
        <TabsContent value="assignments"><RoleAssignmentList /></TabsContent>
        <TabsContent value="roles"><CustomRolesPanel /></TabsContent>
        <TabsContent value="access"><PageAccessPanel /></TabsContent>
      </Tabs>
    </div>
  );
}