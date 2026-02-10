import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";

export interface MigrationStep {
  name: string;
  status: "completed" | "active" | "pending" | "error";
}

interface StepIndicatorProps {
  steps: MigrationStep[];
}

export function StepIndicator({ steps }: StepIndicatorProps) {
  return (
    <View style={styles.container}>
      {steps.map((step, index) => (
        <View key={step.name} style={styles.stepRow}>
          <View style={styles.indicatorColumn}>
            <StepCircle status={step.status} index={index} />
            {index < steps.length - 1 && (
              <View
                style={[
                  styles.line,
                  step.status === "completed" && styles.lineCompleted,
                ]}
              />
            )}
          </View>
          <View style={styles.stepContent}>
            <Text
              style={[
                styles.stepName,
                step.status === "completed" && styles.stepNameCompleted,
                step.status === "active" && styles.stepNameActive,
              ]}
            >
              {step.name}
            </Text>
            <Text style={styles.stepStatus}>
              {step.status === "completed"
                ? "Done"
                : step.status === "active"
                ? "In progress..."
                : step.status === "error"
                ? "Failed"
                : "Waiting"}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function StepCircle({ status, index }: { status: MigrationStep["status"]; index: number }) {
  if (status === "completed") {
    return (
      <View style={[styles.circle, styles.circleCompleted]}>
        <Feather name="check" size={14} color={Colors.palette.white} />
      </View>
    );
  }
  if (status === "active") {
    return (
      <View style={[styles.circle, styles.circleActive]}>
        <View style={styles.activeDot} />
      </View>
    );
  }
  if (status === "error") {
    return (
      <View style={[styles.circle, styles.circleError]}>
        <Feather name="x" size={14} color={Colors.palette.white} />
      </View>
    );
  }
  return (
    <View style={[styles.circle, styles.circlePending]}>
      <Text style={styles.pendingText}>{index + 1}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 0,
  },
  stepRow: {
    flexDirection: "row",
    gap: 14,
  },
  indicatorColumn: {
    alignItems: "center",
    width: 32,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  circleCompleted: {
    backgroundColor: Colors.palette.green,
  },
  circleActive: {
    backgroundColor: Colors.palette.gold + "20",
    borderWidth: 2,
    borderColor: Colors.palette.gold,
  },
  circleError: {
    backgroundColor: Colors.palette.red,
  },
  circlePending: {
    backgroundColor: Colors.palette.gray200,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.palette.gold,
  },
  pendingText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: Colors.palette.gray500,
  },
  line: {
    width: 2,
    height: 28,
    backgroundColor: Colors.palette.gray200,
  },
  lineCompleted: {
    backgroundColor: Colors.palette.green,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 24,
    gap: 2,
  },
  stepName: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 15,
    color: Colors.palette.gray900,
  },
  stepNameCompleted: {
    color: Colors.palette.gray500,
  },
  stepNameActive: {
    color: Colors.palette.gold,
  },
  stepStatus: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: Colors.palette.gray400,
  },
});
