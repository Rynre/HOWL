import React from 'react';
import { useAuth } from '@/lib/AuthContext';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import TrainingMaterials from '@/components/training/TrainingMaterials';
import CourseProgressTab from '@/components/training/CourseProgressTab';
import UpcomingCerts from '@/components/training/UpcomingCerts';

export default function TrainingCenter() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Training Center</h1>
        <p className="text-sm text-neutral-500 mt-1">
          {isAdmin
            ? 'Manage training materials by class, track course progress, and monitor upcoming certifications.'
            : 'Training materials for your classes, your course progress, and upcoming certifications.'}
        </p>
      </div>

      <Tabs defaultValue="materials">
        <TabsList>
          <TabsTrigger value="materials">Materials</TabsTrigger>
          <TabsTrigger value="progress">Course Progress</TabsTrigger>
          <TabsTrigger value="certs">Upcoming Certifications</TabsTrigger>
        </TabsList>
        <TabsContent value="materials" className="mt-4"><TrainingMaterials isAdmin={isAdmin} /></TabsContent>
        <TabsContent value="progress" className="mt-4"><CourseProgressTab isAdmin={isAdmin} user={user} /></TabsContent>
        <TabsContent value="certs" className="mt-4"><UpcomingCerts user={user} isAdmin={isAdmin} /></TabsContent>
      </Tabs>
    </div>
  );
}