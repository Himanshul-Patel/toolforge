package dev.himanshul.toolforge.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.function.BiPredicate;

/**
 * Self-contained implementation of Eugene W. Myers' O(ND) difference algorithm (1986).
 *
 * <p>Finds a shortest edit script (SES) transforming {@code original} into {@code revised}, where
 * {@code N = original.size() + revised.size()} and {@code D} is the minimum number of insertions
 * and deletions required.
 */
public final class MyersDiff {

  private MyersDiff() {}

  public enum EditType {
    EQUAL,
    INSERT,
    DELETE
  }

  public record Edit<T>(EditType type, T value, Integer originalIndex, Integer revisedIndex) {}

  public static <T> List<Edit<T>> diff(List<T> original, List<T> revised) {
    return diff(original, revised, Objects::equals);
  }

  public static <T> List<Edit<T>> diff(
      List<T> original, List<T> revised, BiPredicate<T, T> equalizer) {
    Objects.requireNonNull(original, "original must not be null");
    Objects.requireNonNull(revised, "revised must not be null");
    Objects.requireNonNull(equalizer, "equalizer must not be null");

    int n = original.size();
    int m = revised.size();

    if (n == 0 && m == 0) {
      return List.of();
    }
    if (n == 0) {
      List<Edit<T>> inserts = new ArrayList<>(m);
      for (int y = 0; y < m; y++) {
        inserts.add(new Edit<>(EditType.INSERT, revised.get(y), null, y));
      }
      return inserts;
    }
    if (m == 0) {
      List<Edit<T>> deletes = new ArrayList<>(n);
      for (int x = 0; x < n; x++) {
        deletes.add(new Edit<>(EditType.DELETE, original.get(x), x, null));
      }
      return deletes;
    }

    int max = n + m;
    int[] v = new int[2 * max + 1];
    v[max + 1] = 0;

    List<int[]> trace = new ArrayList<>();
    boolean found = false;

    for (int d = 0; d <= max && !found; d++) {
      // Snapshot v at the start of step d (i.e. end of step d - 1) for backtracking.
      trace.add(v.clone());

      for (int k = -d; k <= d; k += 2) {
        int x;
        if (k == -d || (k != d && v[max + k - 1] < v[max + k + 1])) {
          x = v[max + k + 1]; // down move (insert)
        } else {
          x = v[max + k - 1] + 1; // right move (delete)
        }

        int y = x - k;
        while (x < n && y < m && equalizer.test(original.get(x), revised.get(y))) {
          x++;
          y++;
        }

        v[max + k] = x;

        if (x >= n && y >= m) {
          found = true;
          break;
        }
      }
    }

    return backtrack(trace, original, revised, max);
  }

  private static <T> List<Edit<T>> backtrack(
      List<int[]> trace, List<T> original, List<T> revised, int offset) {
    List<Edit<T>> edits = new ArrayList<>();
    int x = original.size();
    int y = revised.size();

    for (int d = trace.size() - 1; d >= 0; d--) {
      int[] prev = trace.get(d);
      int k = x - y;

      int prevK;
      if (k == -d || (k != d && prev[offset + k - 1] < prev[offset + k + 1])) {
        prevK = k + 1; // arrived via insert
      } else {
        prevK = k - 1; // arrived via delete
      }

      int prevX = prev[offset + prevK];
      int prevY = prevX - prevK;

      while (x > prevX && y > prevY) {
        edits.add(new Edit<>(EditType.EQUAL, original.get(x - 1), x - 1, y - 1));
        x--;
        y--;
      }

      if (d > 0) {
        if (x == prevX) {
          edits.add(new Edit<>(EditType.INSERT, revised.get(y - 1), null, y - 1));
        } else {
          edits.add(new Edit<>(EditType.DELETE, original.get(x - 1), x - 1, null));
        }
      }

      x = prevX;
      y = prevY;
    }

    Collections.reverse(edits);
    return edits;
  }
}
