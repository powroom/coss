import {
  type ColumnDef,
  constructTable,
  createPaginatedRowModel,
  createSortedRowModel,
  type Row,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
} from "@tanstack/table-core";
import { FlexRender } from "@tanstack/table-core/flex-render";
import { storeReactivityBindings } from "@tanstack/table-core/store-reactivity-bindings";

type Flight = {
  arrivalTime: string;
  departureTime: string;
  destination: string;
  duration: string;
  flightCode: string;
  gate: string;
  id: string;
  status: string;
  terminal: string;
};

const flights: Flight[] = [
  {
    arrivalTime: "11:45",
    departureTime: "08:30",
    destination: "Los Angeles",
    duration: "5h 15m",
    flightCode: "AA1234",
    gate: "A12",
    id: "1",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "17:10",
    departureTime: "14:20",
    destination: "San Francisco",
    duration: "4h 50m",
    flightCode: "DL5678",
    gate: "B24",
    id: "2",
    status: "Delayed",
    terminal: "2",
  },
  {
    arrivalTime: "13:30",
    departureTime: "10:15",
    destination: "Miami",
    duration: "3h 15m",
    flightCode: "UA9012",
    gate: "C8",
    id: "3",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "18:20",
    departureTime: "16:45",
    destination: "Seattle",
    duration: "2h 35m",
    flightCode: "SW3456",
    gate: "D15",
    id: "4",
    status: "On Time",
    terminal: "3",
  },
  {
    arrivalTime: "12:30",
    departureTime: "09:00",
    destination: "Salt Lake City",
    duration: "5h 30m",
    flightCode: "JB7890",
    gate: "E3",
    id: "5",
    status: "Cancelled",
    terminal: "2",
  },
  {
    arrivalTime: "14:15",
    departureTime: "11:30",
    destination: "Phoenix",
    duration: "2h 45m",
    flightCode: "AS2345",
    gate: "F7",
    id: "6",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "20:30",
    departureTime: "13:00",
    destination: "Las Vegas",
    duration: "5h 30m",
    flightCode: "HA6789",
    gate: "G12",
    id: "7",
    status: "Delayed",
    terminal: "2",
  },
  {
    arrivalTime: "09:00",
    departureTime: "07:15",
    destination: "Dallas",
    duration: "1h 45m",
    flightCode: "FX0123",
    gate: "H5",
    id: "8",
    status: "Boarding",
    terminal: "1",
  },
  {
    arrivalTime: "08:30",
    departureTime: "06:00",
    destination: "Denver",
    duration: "2h 30m",
    flightCode: "WN4567",
    gate: "I9",
    id: "9",
    status: "Boarding",
    terminal: "2",
  },
  {
    arrivalTime: "15:20",
    departureTime: "12:45",
    destination: "Portland",
    duration: "2h 35m",
    flightCode: "B61234",
    gate: "J14",
    id: "10",
    status: "On Time",
    terminal: "3",
  },
  {
    arrivalTime: "18:45",
    departureTime: "15:30",
    destination: "Atlanta",
    duration: "3h 15m",
    flightCode: "NK8901",
    gate: "K6",
    id: "11",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "12:00",
    departureTime: "09:45",
    destination: "Chicago",
    duration: "2h 15m",
    flightCode: "F92345",
    gate: "L11",
    id: "12",
    status: "Delayed",
    terminal: "2",
  },
  {
    arrivalTime: "14:15",
    departureTime: "11:00",
    destination: "Boston",
    duration: "3h 15m",
    flightCode: "SY6789",
    gate: "M3",
    id: "13",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "16:45",
    departureTime: "13:30",
    destination: "New York",
    duration: "3h 15m",
    flightCode: "G40123",
    gate: "N8",
    id: "14",
    status: "On Time",
    terminal: "3",
  },
  {
    arrivalTime: "11:20",
    departureTime: "08:00",
    destination: "Washington",
    duration: "3h 20m",
    flightCode: "YX5678",
    gate: "O12",
    id: "15",
    status: "Delayed",
    terminal: "2",
  },
  {
    arrivalTime: "13:50",
    departureTime: "10:30",
    destination: "Orlando",
    duration: "3h 20m",
    flightCode: "4U9012",
    gate: "P5",
    id: "16",
    status: "Delayed",
    terminal: "1",
  },
  {
    arrivalTime: "16:30",
    departureTime: "14:00",
    destination: "Houston",
    duration: "2h 30m",
    flightCode: "QF3456",
    gate: "Q9",
    id: "17",
    status: "On Time",
    terminal: "3",
  },
  {
    arrivalTime: "10:00",
    departureTime: "07:30",
    destination: "Minneapolis",
    duration: "2h 30m",
    flightCode: "LH7890",
    gate: "R7",
    id: "18",
    status: "Cancelled",
    terminal: "2",
  },
  {
    arrivalTime: "19:30",
    departureTime: "16:15",
    destination: "Detroit",
    duration: "3h 15m",
    flightCode: "KL2345",
    gate: "S4",
    id: "19",
    status: "Cancelled",
    terminal: "1",
  },
  {
    arrivalTime: "15:10",
    departureTime: "12:00",
    destination: "Philadelphia",
    duration: "3h 10m",
    flightCode: "AF6789",
    gate: "T16",
    id: "20",
    status: "On Time",
    terminal: "3",
  },
  {
    arrivalTime: "12:25",
    departureTime: "09:15",
    destination: "Charlotte",
    duration: "3h 10m",
    flightCode: "BA0123",
    gate: "U10",
    id: "21",
    status: "On Time",
    terminal: "2",
  },
  {
    arrivalTime: "18:00",
    departureTime: "15:45",
    destination: "Nashville",
    duration: "2h 15m",
    flightCode: "IB4567",
    gate: "V8",
    id: "22",
    status: "Delayed",
    terminal: "1",
  },
  {
    arrivalTime: "14:00",
    departureTime: "11:45",
    destination: "Austin",
    duration: "2h 15m",
    flightCode: "EK8901",
    gate: "W13",
    id: "23",
    status: "Cancelled",
    terminal: "3",
  },
  {
    arrivalTime: "16:40",
    departureTime: "13:15",
    destination: "Tampa",
    duration: "3h 25m",
    flightCode: "QR2345",
    gate: "X6",
    id: "24",
    status: "On Time",
    terminal: "2",
  },
  {
    arrivalTime: "11:30",
    departureTime: "08:45",
    destination: "Raleigh",
    duration: "2h 45m",
    flightCode: "TK6789",
    gate: "Y11",
    id: "25",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "12:45",
    departureTime: "10:00",
    destination: "Indianapolis",
    duration: "2h 45m",
    flightCode: "VS3456",
    gate: "Z4",
    id: "26",
    status: "On Time",
    terminal: "2",
  },
  {
    arrivalTime: "20:00",
    departureTime: "17:30",
    destination: "Kansas City",
    duration: "2h 30m",
    flightCode: "LX7890",
    gate: "A8",
    id: "27",
    status: "Delayed",
    terminal: "3",
  },
  {
    arrivalTime: "15:20",
    departureTime: "12:30",
    destination: "Columbus",
    duration: "2h 50m",
    flightCode: "OS1234",
    gate: "B19",
    id: "28",
    status: "On Time",
    terminal: "1",
  },
  {
    arrivalTime: "20:15",
    departureTime: "18:00",
    destination: "Milwaukee",
    duration: "2h 15m",
    flightCode: "SN5678",
    gate: "C22",
    id: "29",
    status: "On Time",
    terminal: "2",
  },
  {
    arrivalTime: "21:30",
    departureTime: "19:15",
    destination: "Memphis",
    duration: "2h 15m",
    flightCode: "TP9012",
    gate: "D6",
    id: "30",
    status: "On Time",
    terminal: "3",
  },
];

const statusDot: Record<string, string> = {
  "On Time": "bg-emerald-500",
  Delayed: "bg-amber-500",
  Cancelled: "bg-red-500",
  Boarding: "bg-blue-500",
};

const plane = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plane-takeoff" aria-hidden="true"><path d="M2 22h20"></path><path d="M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.41 2.41 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z"></path></svg>`;

const sortIcon = {
  asc: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-up size-4 shrink-0 opacity-80" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg>`,
  desc: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down size-4 shrink-0 opacity-80" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>`,
};

const features = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
  },
});

const columns: ColumnDef<typeof features, Flight>[] = [
  {
    cell: () =>
      `<ui-checkbox aria-label="Select row">
        <ui-checkbox-indicator></ui-checkbox-indicator>
      </ui-checkbox>`,
    enableSorting: false,
    id: "select",
  },
  {
    accessorKey: "flightCode",
    cell: ({ row }) =>
      `<div class="font-medium font-mono text-muted-foreground">${row.original.flightCode}</div>`,
  },
  {
    accessorKey: "departureTime",
    cell: ({ row }) => {
      const { arrivalTime, departureTime, duration, status } = row.original;
      const isCancelled = status === "Cancelled";
      return `<div
        class="flex items-center gap-1.5 font-normal tabular-nums
          ${isCancelled ? "text-muted-foreground line-through opacity-50" : ""}"
      >
        <div class="${status === "Delayed" ? "text-warning-foreground" : ""}">
          ${departureTime}
        </div>
        <div
          aria-hidden="true"
          class="flex items-center gap-0.5 opacity-50 before:size-1.5
            before:rounded-full before:border before:border-muted-foreground
            after:h-px after:w-3 after:border-muted-foreground after:border-t
            after:border-dashed"
        ></div>
        <div class="text-muted-foreground ${isCancelled ? "line-through" : ""}">
          ${duration}
        </div>
        <div
          aria-hidden="true"
          class="flex items-center gap-0.5 opacity-50 before:order-1
            before:size-1.5 before:rounded-full before:border
            before:border-muted-foreground after:h-px after:w-3
            after:border-muted-foreground after:border-t after:border-dashed"
        ></div>
        <div>${arrivalTime}</div>
      </div>`;
    },
  },
  {
    accessorKey: "destination",
    cell: ({ row }) =>
      `<div class="font-medium">${row.original.destination}</div>`,
  },
  {
    accessorKey: "status",
    cell: ({ row }) =>
      `<coss-badge data-variant="outline">
        <span
          aria-hidden="true"
          class="size-1.5 rounded-full ${statusDot[row.original.status]}"
        ></span>
        ${row.original.status}
      </coss-badge>`,
  },
  {
    accessorKey: "terminal",
    cell: ({ row }) =>
      `<coss-badge
        class="font-normal tabular-nums"
        data-size="lg"
        data-variant="outline"
      >
        ${plane}
        <span>${row.original.terminal}</span>
      </coss-badge>`,
  },
  { accessorKey: "gate" },
];

const rowHtml = (row: Row<typeof features, Flight>) => {
  const cells = row
    .getAllCells()
    .map((cell) => `<td data-slot="table-cell">${FlexRender({ cell })}</td>`);
  return `<tr data-slot="table-row">${cells.join("")}</tr>`;
};

export function mount(root: HTMLElement) {
  const body = root.querySelector("tbody");
  const all = root.querySelector("thead")?.querySelector("ui-checkbox");
  const heads = root.querySelectorAll<HTMLElement>("th[data-key]");
  const range = root.querySelector("ui-select");
  const pagination = root.querySelector("ui-pagination");
  if (!body || !all || !range || !pagination) return;

  const table = constructTable({
    columns,
    data: flights,
    enableSortingRemoval: false,
    features,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 10 },
      sorting: [{ desc: false, id: "departureTime" }],
    },
  });

  // The page already shows the first rows.
  let { rows } = table.getRowModel();
  const listen = () => {
    rows.forEach((row, index) => {
      const box = body.rows[index]?.querySelector("ui-checkbox");
      box?.addEventListener("checkedchange", (event) => {
        row.toggleSelected(event.detail.value === true);
      });
    });
  };
  listen();

  all.addEventListener("checkedchange", (event) => {
    table.toggleAllPageRowsSelected(event.detail.value === true);
  });
  for (const head of heads) {
    const button = head.querySelector("div");
    const sort = table
      .getColumn(head.dataset.key ?? "")
      ?.getToggleSortingHandler();
    button?.addEventListener("click", (event) => sort?.(event));
    button?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      sort?.(event);
    });
  }
  pagination.addEventListener("pagechange", (event) => {
    table.setPageIndex(event.detail.value - 1);
  });
  range.addEventListener("valuechange", (event) => {
    table.setPageIndex(Number(event.detail.value) - 1);
  });

  table.store.subscribe(() => {
    const page = table.getRowModel().rows;
    if (page !== rows) {
      rows = page;
      body.innerHTML = rows.map(rowHtml).join("");
      listen();
    }
    rows.forEach((row, index) => {
      const element = body.rows[index];
      const box = element?.querySelector("ui-checkbox");
      if (!element || !box) return;
      const selected = row.getIsSelected();
      box.checked = selected;
      if (selected) element.dataset.state = "selected";
      else delete element.dataset.state;
    });
    all.checked =
      table.getIsAllPageRowsSelected() ||
      (table.getIsSomePageRowsSelected() && "indeterminate");

    for (const head of heads) {
      const sorted = table.getColumn(head.dataset.key ?? "")?.getIsSorted();
      head.ariaSort = sorted
        ? { asc: "ascending", desc: "descending" }[sorted]
        : null;
      head.querySelector("svg")?.remove();
      if (sorted)
        head
          .querySelector("div")
          ?.insertAdjacentHTML("beforeend", sortIcon[sorted]);
    }

    const { pageIndex } = table.store.state.pagination;
    pagination.page = pageIndex + 1;
    range.value = String(pageIndex + 1);
  });
}
