# 0047. Each person's own order of the jars

- Status: Accepted
- Date: 2026-12-22

## Context

I-056 (approved on the canvas `i056-reorder-jars`, round 2) lets a person drag their jars into an order that every list
of jars follows. A family jar (F-037) is one jar seen by all members, and the owner wants each member to have their own
order, with family and own jars mixed. So the place can't be a column on `jars`.

## Decision

- **A row per person and jar**: `jar_positions` (`user_id`, `jar_id`, `position`), the key being the pair. Rows go with
  the account and with the jar.
- **No rows until the first move.** Without them the order is as before: the family's jars first, then the person's own,
  each oldest first (`JarOrder.Sort`). Nothing had to be filled in for the people there already.
- **A jar without a row comes last**, the one the person got first before the others. So a new jar, or one another
  member adds or shares, is at the end without writing rows for every member. One case writes them: a person without an
  order who adds a family jar, which the first order would put before their own.
- **The whole order is sent** (`PUT /api/jars/order`), not one move. The server drops ids the person doesn't see and adds
  the jars the sender didn't know of at the end (`JarOrder.Of`), so an old list on another device can't lose a jar.
- **The page shows the new order at once** and saves moves one after another; a failed save brings the server's order
  back with a message.
- **Dragging is the app's own hook** (`useShelfDrag`), no drag library. F-029's `useDragToSlot` moves rows in one column
  by a grip; the shelf is a grid whose jars are held themselves, so it wasn't reused.

## Consequences

- The Budget page's jars are sorted by the person's order too (`JarPlanLines`), in every list. `jar_budgets.order`, the order
  the jars were planned in, places closed jars (after the open ones) and still says which jar *Fill by this month's
  plan* fills first (`BudgetJarLine.PlanOrder`): moving a jar on the shelf doesn't change where money goes.
- *Split the saved money* keeps its planned jars above the others, each part in the person's order.
- Two devices that move jars one after another: the last one saved wins. If both save a person's very first order at the
  same moment, one of them gets the failure message and then the other's order.
