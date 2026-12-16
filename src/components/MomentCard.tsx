import { useState } from "react";
import { motion } from "framer-motion";
import { MapPin, Calendar, Trash2, Pencil } from "lucide-react";
import { format } from "date-fns";
import type { MomentWithImages } from "@/hooks/useMoments";
import { ImageGallery } from "@/components/ImageGallery";
import { parseLocalDate } from "@/lib/dates";

const MAX_THUMBNAILS = 4;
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

interface MomentCardProps {
  moment: MomentWithImages;
  index: number;
  onDelete: (id: string) => void;
  onEdit: (moment: MomentWithImages) => void;
}

export function MomentCard({ moment, index, onDelete, onEdit }: MomentCardProps) {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  return (
    <>
      <ImageGallery
        images={moment.images}
        initialIndex={galleryIndex}
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
      />
      <motion.article
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.08, duration: 0.4 }}
        id={`moment-${moment.id}`}
        className="group relative flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        {moment.images.length > 0 && (
          <div className={`mb-4 grid gap-2 ${moment.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
            {moment.images.slice(0, MAX_THUMBNAILS).map((img, i) => {
              const hidden = moment.images.length - MAX_THUMBNAILS;
              const showMore = i === MAX_THUMBNAILS - 1 && hidden > 0;
              return (
                <div
                  key={moment.imagePaths[i] ?? i}
                  className="relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl"
                  onClick={() => { setGalleryIndex(i); setGalleryOpen(true); }}
                >
                  <img src={img} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  {showMore && (
                    <div className="absolute inset-0 flex items-center justify-center bg-foreground/50 font-display text-2xl font-semibold text-background">
                      +{hidden}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      <h3 className="mb-1 font-display text-xl font-semibold text-foreground">{moment.title}</h3>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" />
          {format(parseLocalDate(moment.moment_date), "MMMM d, yyyy")}
        </span>
        {moment.location && (
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {moment.location}
          </span>
        )}
      </div>

      {moment.content && <p className="text-sm leading-relaxed text-foreground/80">{moment.content}</p>}

      <div className="mt-auto pt-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>by {moment.createdByName}</span>
        <div className="flex items-center gap-2 opacity-100 sm:opacity-0 transition-opacity sm:group-hover:opacity-100">
          <button
            onClick={() => onEdit(moment)}
            className="hover:text-primary"
            aria-label="Edit moment"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                className="hover:text-destructive"
                aria-label="Delete moment"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete "{moment.title}"?</AlertDialogTitle>
                <AlertDialogDescription>
                  This moment and its photos will be permanently deleted. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => onDelete(moment.id)}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      </motion.article>
    </>
  );
}
