# Diagrams (Mermaid) — keep in sync with implementation

## Components
```mermaid
flowchart LR
    USER[Browser player] --> REACT[React UI]
    REACT --> ADAPTER[Game controller]
    ADAPTER --> SIM[Pure TS simulation]
    SIM --> RNG[Seeded PRNG and virtual clock]
    SIM --> LOB[Price-time order book]
    SIM --> AGENTS[Market agents]
    SIM --> LEDGER[Portfolio ledger]
    ADAPTER --> IDB[(IndexedDB)]
    REACT --> CONTENT[Lessons / Scenarios / Questions]
    ADAPTER --> REPLAY[Replay and scoring]
    REPLAY --> IDB
```

## A quote and fill lifecycle
```mermaid
sequenceDiagram
    actor Player
    participant UI as Quote UI
    participant C as Controller
    participant R as Risk validator
    participant E as Engine
    participant B as Order Book
    participant P as Portfolio
    Player->>UI: Submit bid and ask
    UI->>C: Validated UI price and quantity
    C->>R: Check budget/position risk
    alt quote invalid
        R-->>UI: Reject with reason
    else allowed
        C->>E: Dispatch player order actions
        E->>B: Match or rest orders
        B-->>E: Fills and order changes
        E->>P: Apply fees, cash, inventory
        E-->>C: Ordered public events and snapshot
        C-->>UI: Render market and feedback
    end
```

## Session lifecycle
```mermaid
stateDiagram-v2
    [*] --> created
    created --> ready
    ready --> running
    running --> paused
    paused --> running
    running --> finished
    paused --> finished
    created --> invalid
    ready --> invalid
    invalid --> [*]
    finished --> [*]
```

## Learning → replay loop
```mermaid
flowchart TD
    A[Learn concept] --> B[Interactive practice]
    B --> C[Choose scenario]
    C --> D[Place bid/ask quotes]
    D --> E[Observe fills and events]
    E --> F{Session over?}
    F -- No --> D
    F -- Yes --> G[Metrics and transparent debrief]
    G --> H[Replay key mistakes]
    H --> I[Retry with new policy]
    I --> C
```

## Release dependency graph
```mermaid
flowchart TD
    P0[0 Foundation] --> P1[1 Engine]
    P0 --> P2[2 UI game]
    P1 --> P2
    P2 --> P3[3 Academy]
    P2 --> P4[4 Scenarios]
    P3 --> P5[5 Assessments]
    P4 --> P5
    P4 --> P6[6 Replay & metrics]
    P5 --> P9[9 OSS release]
    P6 --> P7[7 Daily & sharing]
    P7 --> P8[8 Polish, PWA & accessibility]
    P8 --> P9
    P9 -. Optional RFC .-> P10[10 Post-v1]
```
