import React from 'react';
import SignedImage from '@/components/ui/SignedImage';
import { statusBadge } from '@/lib/certStatus';

export default function CertWalletCard({ cert }) {
  const badge = statusBadge(cert.expiration_date);
  return (
    <div className="relative rounded-xl overflow-hidden border border-neutral-200 shadow-sm bg-white">
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wide text-red-600">Red Cross Certification</p>
            <h4 className="font-semibold text-base leading-tight mt-0.5 truncate text-neutral-800">{cert.certification_name}</h4>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full border bg-white ${badge.className} shrink-0`}>
            {badge.label}
          </span>
        </div>
        <div className="mt-4 space-y-0.5 text-xs text-neutral-500">
          {cert.certification_number && <p>Cert #: {cert.certification_number}</p>}
          {cert.issue_date && <p>Issued: {cert.issue_date}</p>}
          {cert.expiration_date && <p>Expires: {cert.expiration_date}</p>}
        </div>
      </div>
      {cert.certificate_file_url && (
        <div className="bg-white">
          <SignedImage src={cert.certificate_file_url} alt={cert.certification_name} className="w-full h-28 object-cover" fittingType="fit" />
        </div>
      )}
    </div>
  );
}