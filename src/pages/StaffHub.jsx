import React from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import Shifts from '@/pages/Shifts';
import Availability from '@/pages/Availability';
import TimeOff from '@/pages/TimeOff';
import Timesheets from '@/pages/Timesheets';
import Meetings from '@/pages/Meetings';

export default function StaffHub() {
  return (
    <Tabs defaultValue="shifts">
      <div className="px-8 pt-5 pb-3 border-b border-neutral-200 bg-white">
        <TabsList>
          <TabsTrigger value="shifts">Shifts</TabsTrigger>
          <TabsTrigger value="availability">Availability</TabsTrigger>
          <TabsTrigger value="timeoff">Time Off</TabsTrigger>
          <TabsTrigger value="timesheets">Timesheets</TabsTrigger>
          <TabsTrigger value="meetings">Meetings</TabsTrigger>
        </TabsList>
      </div>
      <div>
        <TabsContent value="shifts"><Shifts /></TabsContent>
        <TabsContent value="availability"><Availability /></TabsContent>
        <TabsContent value="timeoff"><TimeOff /></TabsContent>
        <TabsContent value="timesheets"><Timesheets /></TabsContent>
        <TabsContent value="meetings"><Meetings /></TabsContent>
      </div>
    </Tabs>
  );
}