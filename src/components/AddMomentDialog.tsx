import { useState, useRef, useEffect } from "react";
import { ImagePlus, MapPin, X, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { MomentWithImages } from "@/hooks/useMoments";

interface AddMomentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (input: { title: string; date: string; text: string; location?: string; imageFiles: File[] }) => Promise<void>;
  onEdit?: (id: string, input: { title: string; date: string; text: string; location?: string; newImageFiles: File[]; removedImageUrls: string[] }) => Promise<void>;
  editingMoment?: MomentWithImages | null;
}

export function AddMomentDialog({ open, onOpenChange, onAdd, onEdit, editingMoment }: AddMomentDialogProps) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [text, setText] = useState("");
  const [location, setLocation] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [removedImageUrls, setRemovedImageUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isEditing = !!editingMoment;

  useEffect(() => {
    if (editingMoment && open) {
      setTitle(editingMoment.title);
      setDate(editingMoment.moment_date);
      setText(editingMoment.content || "");
      setLocation(editingMoment.location || "");
      setExistingImages(editingMoment.images);
      setRemovedImageUrls([]);
      setFiles([]);
      setNewPreviews([]);
    }
  }, [editingMoment, open]);

  const reset = () => {
    setTitle("");
    setDate(new Date().toISOString().split("T")[0]);
    setText("");
    setLocation("");
    setFiles([]);
    setNewPreviews([]);
    setExistingImages([]);
    setRemovedImageUrls([]);
  };

  const totalImages = existingImages.length + newPreviews.length;

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    newFiles.forEach((file) => {
      if (totalImages + files.length >= 4) return;
      const reader = new FileReader();
      reader.onload = () => {
        setNewPreviews((prev) => (prev.length + existingImages.length < 4 ? [...prev, reader.result as string] : prev));
        setFiles((prev) => (prev.length + existingImages.length < 4 ? [...prev, file] : prev));
      };
      reader.readAsDataURL(file);
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeNewImage = (index: number) => {
    setNewPreviews((prev) => prev.filter((_, i) => i !== index));
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (url: string) => {
    setExistingImages((prev) => prev.filter((img) => img !== url));
    setRemovedImageUrls((prev) => [...prev, url]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    setSubmitting(true);
    try {
      if (isEditing && onEdit) {
        await onEdit(editingMoment.id, {
          title: title.trim(),
          date,
          text: text.trim(),
          location: location.trim() || undefined,
          newImageFiles: files,
          removedImageUrls,
        });
      } else {
        await onAdd({
          title: title.trim(),
          date,
          text: text.trim(),
          location: location.trim() || undefined,
          imageFiles: files,
        });
      }
      reset();
      onOpenChange(false);
    } catch {
      // error handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{isEditing ? "Edit Moment" : "New Moment"}</DialogTitle>
          <DialogDescription>{isEditing ? "Update the details of this moment." : "Capture something beautiful you want to remember."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="moment-title">Title</Label>
            <Input id="moment-title" placeholder="Our sunset picnic..." value={title} onChange={(e) => setTitle(e.target.value)} className="bg-card" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="moment-date">Date</Label>
            <Input id="moment-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-card" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="moment-text">What happened?</Label>
            <Textarea id="moment-text" placeholder="Tell the story of this moment..." value={text} onChange={(e) => setText(e.target.value)} rows={3} className="bg-card" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="moment-location">
              <MapPin className="mr-1 inline h-4 w-4" /> Location (optional)
            </Label>
            <Input id="moment-location" placeholder="Paris, rooftop bar..." value={location} onChange={(e) => setLocation(e.target.value)} className="bg-card" />
          </div>

          <div className="space-y-2">
            <Label>Photos (up to 4)</Label>
            <div className="flex flex-wrap gap-2">
              {existingImages.map((img) => (
                <div key={img} className="relative h-20 w-20 overflow-hidden rounded-lg border">
                  <img src={img} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removeExistingImage(img)} className="absolute right-0.5 top-0.5 rounded-full bg-foreground/70 p-0.5 text-background hover:bg-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {newPreviews.map((img, i) => (
                <div key={`new-${i}`} className="relative h-20 w-20 overflow-hidden rounded-lg border">
                  <img src={img} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removeNewImage(i)} className="absolute right-0.5 top-0.5 rounded-full bg-foreground/70 p-0.5 text-background hover:bg-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {existingImages.length + newPreviews.length < 4 && (
                <button type="button" onClick={() => fileRef.current?.click()} className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                  <ImagePlus className="h-6 w-6" />
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFiles} />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={!title.trim() || !date || submitting}>
            {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : isEditing ? "Update Moment" : "Save Moment"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
