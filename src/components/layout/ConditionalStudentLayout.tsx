
'use client';

import React, { useEffect, useState } from 'react';
import StudentNavbar from '@/components/layout/StudentNavbar';
import StudentSidebar from '@/components/layout/StudentSidebar';
import api from '@/lib/api';

export default function ConditionalStudentLayout({
    children
}: {
    children: React.ReactNode;
}) {
    const [isStudent, setIsStudent] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        const checkUser = async () => {
            try {
                const res = await api.get('/users/me');
                const role = res.data?.role || res.data?.user?.role;

                setIsStudent(role === 'STUDENT');
            } catch {
                setIsStudent(false);
            } finally {
                setChecking(false);
            }
        };

        checkUser();
    }, []);

    if (checking) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-100/60">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-700"></div>
            </div>
        );
    }

    if (!isStudent) {
        return <>{children}</>;
    }

    return (
        <div className="min-h-screen flex flex-col bg-slate-100/60 font-sans">
            <StudentNavbar
                isCollapsed={isCollapsed}
                onToggleSidebar={() => setIsCollapsed(!isCollapsed)}
            />

            <div className="flex flex-1 overflow-hidden">
                <StudentSidebar isCollapsed={isCollapsed} />

                <main className="flex-1 overflow-y-auto p-6 md:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
}

