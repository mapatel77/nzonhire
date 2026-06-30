'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const profileSchema = z.object({
  full_name: z.string().min(2, 'Name too short'),
  phone: z.string().optional(),
});
type ProfileForm = z.infer<typeof profileSchema>;

export default function RenterProfilePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { register, handleSubmit, reset } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loadProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from('users').select('*').eq('id', user.id).single();
    if (data) reset({ full_name: data.full_name ?? '', phone: data.phone ?? '' });
    setLoading(false);
  }, [reset]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const onSubmit = async (formData: ProfileForm) => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from('users')
      .update({ full_name: formData.full_name, phone: formData.phone ?? null })
      .eq('id', user.id);
    setSaving(false);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Profile updated', description: 'Your changes have been saved.' });
    }
  };

  if (loading) return <div className="animate-pulse space-y-4"><div className="h-8 w-48 rounded bg-slate-200" /><div className="h-24 rounded-xl bg-slate-200" /></div>;

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="text-2xl font-bold text-slate-900">Profile Settings</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-xl border bg-white p-6">
        <div className="space-y-2">
          <Label>Full Name</Label>
          <Input {...register('full_name')} placeholder="Your full name" />
        </div>
        <div className="space-y-2">
          <Label>Phone Number</Label>
          <Input {...register('phone')} placeholder="+64 ..." type="tel" />
        </div>
        <Button type="submit" disabled={saving} className="bg-brand-500 hover:bg-brand-600">
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>
    </div>
  );
}