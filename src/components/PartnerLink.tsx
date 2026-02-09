import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Heart, Mail, Check, Loader2, LogOut, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export function PartnerLink() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { toast } = useToast();
  const [partnerEmail, setPartnerEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<any[]>([]);
  const [sentInvite, setSentInvite] = useState<any | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!user || !profile) return;

    // Check for pending invites sent TO this user
    const fetchInvites = async () => {
      const { data } = await supabase
        .from("couple_invites")
        .select("*, inviter:profiles!couple_invites_inviter_id_fkey(display_name, email)")
        .eq("invitee_email", profile.email!)
        .eq("status", "pending");
      setPendingInvites(data || []);
    };

    // Check for invites sent BY this user
    const fetchSentInvite = async () => {
      const { data } = await supabase
        .from("couple_invites")
        .select("*")
        .eq("inviter_id", user.id)
        .eq("status", "pending")
        .maybeSingle();
      setSentInvite(data);
    };

    fetchInvites();
    fetchSentInvite();
  }, [user, profile]);

  const sendInvite = async () => {
    if (!user || !partnerEmail.trim()) return;
    setSending(true);
    try {
      const { error } = await supabase.rpc("create_couple_and_invite", {
        p_invitee_email: partnerEmail.trim().toLowerCase(),
      });
      if (error) throw error;

      await refreshProfile();
      toast({ title: "Invite sent! 💌", description: `Tell ${partnerEmail} to sign up using that exact email. Once they log in, they'll see your invite and can accept it.`, duration: 8000 });
      setSentInvite({ invitee_email: partnerEmail });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const acceptInvite = async (invite: any) => {
    setAccepting(true);
    try {
      // Link self to the couple
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({ couple_id: invite.couple_id })
        .eq("id", user!.id);
      if (profileErr) throw profileErr;

      // Update invite status
      const { error: inviteErr } = await supabase
        .from("couple_invites")
        .update({ status: "accepted" })
        .eq("id", invite.id);
      if (inviteErr) throw inviteErr;

      await refreshProfile();
      toast({ title: "You're linked! 💕", description: "You can now share moments together." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <Button variant="ghost" size="icon" onClick={signOut} title="Sign out" className="absolute right-4 top-4">
        <LogOut className="h-4 w-4" />
      </Button>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md text-center"
      >
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-blush">
          <Heart className="h-10 w-10 text-rose" fill="currentColor" />
        </div>

        <h2 className="mb-2 font-display text-3xl font-bold text-foreground">
          Hi, {profile?.display_name}!
        </h2>
        <p className="mb-8 text-muted-foreground">Link with your partner to start saving moments together</p>

        {/* Pending invites TO this user */}
        {pendingInvites.length > 0 && (
          <div className="mb-8 space-y-3">
            <h3 className="text-sm font-medium text-muted-foreground">You have an invite!</h3>
            {pendingInvites.map((invite) => (
              <div key={invite.id} className="flex items-center justify-between rounded-xl border bg-card p-4">
                <div className="text-left">
                  <p className="font-medium text-foreground">{invite.inviter?.display_name}</p>
                  <p className="text-sm text-muted-foreground">{invite.inviter?.email}</p>
                </div>
                <Button onClick={() => acceptInvite(invite)} disabled={accepting} size="sm">
                  {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="mr-1 h-4 w-4" /> Accept</>}
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Already sent invite */}
        {sentInvite && !pendingInvites.length && (
          <div className="mb-8 rounded-xl border bg-card p-6 space-y-3">
            <Mail className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              Invite sent to <strong>{sentInvite.invitee_email}</strong>
            </p>
            <div className="text-left text-sm text-muted-foreground space-y-1">
              <p className="font-medium text-foreground text-xs uppercase tracking-wide">How it works:</p>
              <ol className="list-decimal list-inside space-y-1 text-xs">
                <li>Share this app's link with your partner</li>
                <li>They sign up using <strong>{sentInvite.invitee_email}</strong></li>
                <li>After verifying their email & logging in, they'll see your invite</li>
                <li>They accept — and you're linked! 💕</li>
              </ol>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-2"
              onClick={() => setSentInvite(null)}
            >
              <RefreshCw className="mr-2 h-3 w-3" />
              Send to a different email
            </Button>
          </div>
        )}

        {/* Send invite form */}
        {!sentInvite && pendingInvites.length === 0 && (
          <div className="space-y-4 text-left">
            <div className="space-y-2">
              <Label htmlFor="partner-email">Partner's Email</Label>
              <Input
                id="partner-email"
                type="email"
                placeholder="partner@example.com"
                value={partnerEmail}
                onChange={(e) => setPartnerEmail(e.target.value)}
                className="bg-card"
              />
            </div>
            <Button onClick={sendInvite} className="w-full" size="lg" disabled={sending || !partnerEmail.trim()}>
              {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
              Send Invite
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
