import React, { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ShieldAlert } from 'lucide-react';
import IncidentTab from '@/components/safety/IncidentTab';
import InspectionTab from '@/components/safety/InspectionTab';
import ProcedureTab from '@/components/safety/ProcedureTab';
import EmergencyContactTab from '@/components/safety/EmergencyContactTab';

export default function Safety() {
  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><ShieldAlert className="w-6 h-6 text-red-600" /> Safety & Incident Reporting</h1>
        <p className="text-sm text-neutral-500 mt-1">Report incidents, injuries, emergencies, and equipment problems. Track inspections, corrective actions, follow-ups, and emergency procedures.</p>
      </div>
      <Tabs defaultValue="incidents">
        <TabsList className="mb-4">
          <TabsTrigger value="incidents">Incident Reports</TabsTrigger>
          <TabsTrigger value="inspections">Safety Inspections</TabsTrigger>
          <TabsTrigger value="procedures">Emergency Procedures</TabsTrigger>
          <TabsTrigger value="contacts">Emergency Contacts</TabsTrigger>
        </TabsList>
        <TabsContent value="incidents"><IncidentTab /></TabsContent>
        <TabsContent value="inspections"><InspectionTab /></TabsContent>
        <TabsContent value="procedures"><ProcedureTab /></TabsContent>
        <TabsContent value="contacts"><EmergencyContactTab /></TabsContent>
      </Tabs>
    </div>
  );
}