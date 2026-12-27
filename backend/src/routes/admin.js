import express from "express";

import {
  authenticate,
  authorize
} from "../middleware/auth.js";

import {
  triggerSimulation
} from "../services/simulator.js";

const router = express.Router();

router.post(
  "/:id/simulate",
  authenticate,
  authorize("admin"),

  async (req, res) => {
    try {
      const matchId = req.params.id;

      if (matchId !== "demo") {
        return res.status(404).json({
          message: "Simulated match not found."
        });
      }

      const event = await triggerSimulation();

      if (!event) {
        return res.status(409).json({
          message:
            "A delivery is already being simulated. Please retry."
        });
      }

      return res.status(200).json({
        message: "Delivery simulated successfully.",
        ball: event
      });

    } catch (error) {
      console.error(
        "Admin simulation error:",
        error.message
      );

      return res.status(500).json({
        message: "Unable to simulate delivery."
      });
    }
  }
);

export default router;