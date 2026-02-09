import { useState } from "react";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SetupScreenProps {
  onComplete: (name: string, partnerName: string) => void;
}

export function SetupScreen({ onComplete }: SetupScreenProps) {
  const [name, setName] = useState("");
  const [partnerName, setPartnerName] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && partnerName.trim()) {
      onComplete(name.trim(), partnerName.trim());
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="w-full max-w-md text-center"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
          className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-blush"
        >
          <Heart className="h-10 w-10 text-rose" fill="currentColor" />
        </motion.div>

        <h1 className="mb-2 font-display text-4xl font-bold text-foreground">
          Our Moments
        </h1>
        <p className="mb-8 text-muted-foreground">
          Capture the beautiful moments of your year together
        </p>

        <form onSubmit={handleSubmit} className="space-y-5 text-left">
          <div className="space-y-2">
            <Label htmlFor="name">Your Name</Label>
            <Input
              id="name"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-card"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="partner">Partner's Name</Label>
            <Input
              id="partner"
              placeholder="Enter your partner's name"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="bg-card"
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={!name.trim() || !partnerName.trim()}
            size="lg"
          >
            Begin Your Journey
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
