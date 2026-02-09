import { useState, useRef } from "react";
import { ImagePlus, MapPin, X } from "lucide-react";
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
import type { Moment } from "@/types/moment";

interface AddMomentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (moment: Omit<Moment, "id" | "createdAt">) => void;
  userName: string;
}

export function AddMomentDialog({ open, onOpenChange, onAdd, userName }: AddMomentDialogProps) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [text, setText] = useState("");
  const [location, setLocation] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setTitle("");
    setDate(new Date().toISOString().split("T")[0]);
    setText("");
    setLocation("");
    setImages([]);
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (images.length >= 4) return;
      const reader = new FileReader();
      reader.onload = () => {
        setImages((prev) => (prev.length < 4 ? [...prev, reader.result as string] : prev));
      };
      reader.readAsDataURL(file);
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    onAdd({
      title: title.trim(),
      date,
      text: text.trim(),
      location: location.trim() || undefined,
      images,
      createdBy: userName,
    });
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">New Moment</DialogTitle>
          <DialogDescription>Capture something beautiful you want to remember.</DialogDescription>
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

          {/* Images */}
          <div className="space-y-2">
            <Label>Photos (up to 4)</Label>
            <div className="flex flex-wrap gap-2">
              {images.map((img, i) => (
                <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg border">
                  <img src={img} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removeImage(i)} className="absolute right-0.5 top-0.5 rounded-full bg-foreground/70 p-0.5 text-background hover:bg-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {images.length < 4 && (
                <button type="button" onClick={() => fileRef.current?.click()} className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                  <ImagePlus className="h-6 w-6" />
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFiles} />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={!title.trim() || !date}>
            Save Moment
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
