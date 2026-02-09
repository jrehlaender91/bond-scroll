import { useState, useEffect } from "react";
import { Loader2, Trash2, Unlink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProfileDialog({ open, onOpenChange }: EditProfileDialogProps) {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { toast } = useToast();
  const [displayName, setDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  useEffect(() => {
    if (profile && open) {
      setDisplayName(profile.display_name);
      setNewEmail("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }, [profile, open]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !profile) return;
    setSavingName(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: displayName.trim() })
        .eq("id", profile.id);
      if (error) throw error;
      await refreshProfile();
      toast({ title: "Display name updated" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSavingName(false);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setSavingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({
        email: newEmail.trim(),
      });
      if (error) throw error;
      toast({
        title: "Confirmation sent",
        description: "Check both your old and new email inboxes to confirm the change.",
      });
      setNewEmail("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      toast({ title: "Error", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      toast({ title: "Password updated" });
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit Profile</DialogTitle>
          <DialogDescription>Update your name, email, or password.</DialogDescription>
        </DialogHeader>

        {/* Display Name */}
        <form onSubmit={handleSaveName} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="profile-name">Display Name</Label>
            <Input
              id="profile-name"
              placeholder="Your name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              className="bg-card"
            />
          </div>
          <Button type="submit" className="w-full" size="sm" disabled={!displayName.trim() || savingName}>
            {savingName ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Update Name"}
          </Button>
        </form>

        <Separator />

        {/* Change Email */}
        <form onSubmit={handleChangeEmail} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="profile-email">Change Email</Label>
            <p className="text-xs text-muted-foreground">Current: {user?.email}</p>
            <Input
              id="profile-email"
              type="email"
              placeholder="new@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              maxLength={255}
              className="bg-card"
            />
          </div>
          <Button type="submit" className="w-full" size="sm" variant="outline" disabled={!newEmail.trim() || savingEmail}>
            {savingEmail ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : "Change Email"}
          </Button>
        </form>

        <Separator />

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="profile-password">New Password</Label>
            <Input
              id="profile-password"
              type="password"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              className="bg-card"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-confirm-password">Confirm Password</Label>
            <Input
              id="profile-confirm-password"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              className="bg-card"
            />
          </div>
          <Button type="submit" className="w-full" size="sm" variant="outline" disabled={!newPassword || !confirmPassword || savingPassword}>
            {savingPassword ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Change Password"}
          </Button>
        </form>
        <Separator />

        {/* Unlink Partner & Delete Account */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-destructive">Danger Zone</p>

          {profile?.couple_id && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="w-full border-destructive/30 text-destructive hover:bg-destructive/10" size="sm">
                  <Unlink className="mr-2 h-4 w-4" />
                  Unlink from Partner
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Unlink from partner?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will remove the link between you and your partner. Your moments will remain, but you'll both need to re-link to share new ones.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      setUnlinking(true);
                      try {
                        const coupleId = profile!.couple_id!;
                        // Clean up invites for this couple
                        await supabase
                          .from("couple_invites")
                          .update({ status: "expired" })
                          .eq("couple_id", coupleId);
                        // Unlink both partners
                        const { error } = await supabase
                          .from("profiles")
                          .update({ couple_id: null })
                          .eq("couple_id", coupleId);
                        if (error) throw error;
                        // Delete couple record
                        await supabase.from("couples").delete().eq("id", coupleId);
                        await refreshProfile();
                        onOpenChange(false);
                        toast({ title: "Unlinked", description: "You've been unlinked from your partner." });
                      } catch (err: any) {
                        toast({ title: "Error", description: err.message, variant: "destructive" });
                      } finally {
                        setUnlinking(false);
                      }
                    }}
                    disabled={unlinking}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {unlinking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Unlink
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full" size="sm">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete your account, all your moments, and unlink you from your partner. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      const { data: { session } } = await supabase.auth.getSession();
                      const res = await supabase.functions.invoke("delete-account", {
                        headers: { Authorization: `Bearer ${session?.access_token}` },
                      });
                      if (res.error) throw res.error;
                      toast({ title: "Account deleted" });
                      await signOut();
                    } catch (err: any) {
                      toast({ title: "Error", description: err.message, variant: "destructive" });
                      setDeleting(false);
                    }
                  }}
                  disabled={deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Delete Account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </DialogContent>
    </Dialog>
  );
}
