import type { Lesson } from "./types";

// Track 1: Networking Foundations. Written for someone who has never heard of an IP address.

export const TRACK1_LESSONS: Lesson[] = [
  // ------------------------------------------------------------------- 1
  {
    id: "what-is-a-network",
    number: 1,
    title: "What Is a Network?",
    minutes: 15,
    summary: "Devices, links, and the packets that travel between them.",
    objectives: [
      "Explain what a network is in one sentence",
      "Tell the difference between a client and a server",
      "Explain why data travels in small packets instead of one big piece",
      "Send your first ping and watch it travel",
    ],
    sections: [
      {
        heading: "Two computers and a cable",
        blocks: [
          { kind: "p", text: "A [[network]] is two or more devices connected so they can send each other data. That's it. Everything else in this course is detail about *how* they do it." },
          { kind: "diagram", id: "network-basic", caption: "The smallest possible network: two nodes, one link, data moving between them." },
          { kind: "p", text: "Each device on a network is called a [[node]]. The connection between two nodes is a [[link]]: a copper cable, a Wi-Fi signal, a fiber-optic line under the ocean. Laptops, phones, printers, servers and routers are all nodes." },
          { kind: "callout", tone: "analogy", title: "Think of it like roads", text: "Nodes are buildings, links are roads, and data is the traffic. A network is the road system that lets anything get from one building to another." },
        ],
      },
      {
        heading: "Clients and servers",
        blocks: [
          { kind: "p", text: "Most conversations on a network have two roles. The [[client]] starts the conversation by asking for something. The [[server]] waits for requests and answers them." },
          { kind: "list", items: [
            "Your browser (client) asks a web server for a page.",
            "Your laptop (client) asks a DNS server what address a name like news.example has.",
            "An AI agent (client) asks a tool server to run a tool.",
          ] },
          { kind: "p", text: "\"Server\" describes a *role*, not a special kind of machine. Any computer running a program that answers requests is acting as a server." },
        ],
      },
      {
        heading: "Why data is split into packets",
        blocks: [
          { kind: "p", text: "When you download a photo, it doesn't travel as one giant blob. It's chopped into hundreds of small pieces called [[packet|packet]]s, usually no bigger than about 1,500 bytes each. Every packet carries its own address label, travels on its own, and gets put back together at the other end." },
          { kind: "p", text: "Why bother? Three reasons:" },
          { kind: "list", ordered: true, items: [
            "**Sharing.** Many conversations can share the same link by taking turns, packet by packet. One huge file can't hog the cable.",
            "**Recovery.** If one packet gets lost, only that small piece needs to be resent, not the whole file.",
            "**Flexibility.** Each packet can be routed independently, so the network can work around a broken path.",
          ] },
          { kind: "callout", tone: "analogy", title: "Like moving house", text: "You don't move a house in one piece. You pack it into labelled boxes, send them in different trucks, and unpack at the new address. Packets are the boxes." },
        ],
      },
      {
        heading: "Your network and the internet",
        blocks: [
          { kind: "p", text: "The devices in one office or home form a [[lan]] (local area network). They can reach each other directly. To reach anything outside, packets go through a [[router]], a device that connects networks together and forwards packets toward their destination." },
          { kind: "diagram", id: "lan-vs-internet", caption: "A LAN connects to the internet through a router. The internet is a huge web of other networks connected by more routers." },
          { kind: "p", text: "The [[internet]] is simply a network of networks: millions of LANs joined together by routers run by internet providers. When you load a website, your packets hop from router to router across several of these networks until they reach the server." },
        ],
      },
      {
        heading: "Meet the network you'll use in this course",
        blocks: [
          { kind: "p", text: "Every lab in this course uses the same small company network, simulated packet by packet in your browser. On the left is the office: two laptops and a machine running an AI agent. In the middle is the company firewall and two servers. On the right is the internet: a news site, an AI tool service, and one host nobody recognises." },
          { kind: "p", text: "Your first tool is [[ping]]. It sends a tiny message to another machine that says \"please echo this back\", and times how long the reply takes. It's the network equivalent of shouting \"hello?\" down a hallway and listening for the echo." },
          { kind: "callout", tone: "tip", text: "The lab runs in slow motion so you can see packets move. Real networks are thousands of times faster: a ping across this whole network takes less than a tenth of a second." },
        ],
      },
    ],
    lab: {
      intro: "The office is already busy: the moving dots are real packets from people browsing and the AI agent working. Now send some of your own.",
      tools: ["ping", "browse"],
      from: "laptop-a",
      to: "172.16.0.20",
      url: "http://intranet.corp/",
      speed: 0.02,
      steps: [
        { text: "Ping the **Web Server** (172.16.0.20) from **Laptop A** and get a reply.", hint: "In the Ping tool, keep 'From' as Laptop A, set 'To' to Web Server, and press Send ping. Watch the blue dot go out and come back." },
        { text: "Pause the simulation and **click any moving packet** to look inside it.", hint: "Use the Pause button at the top, then click a dot on the map. A panel opens showing the packet's layers." },
        { text: "Load **http://intranet.corp/** from **Laptop B**.", hint: "In the Browse tool, change 'From' to Laptop B and press Load page. Count how many packets one page load takes." },
      ],
    },
    quiz: [
      { q: "What is the simplest definition of a network?", options: ["The internet", "Two or more devices connected so they can exchange data", "A collection of servers", "Wi-Fi"], answer: 1, explain: "Any two connected devices that can send each other data form a network. The internet is just a very large one." },
      { q: "Your browser asks a website for a page. Which one is the client?", options: ["The website", "The router", "Your browser", "Both"], answer: 2, explain: "The client starts the conversation by asking. The server answers." },
      { q: "Why is data split into packets?", options: ["It's encrypted that way", "So links can be shared and lost pieces can be resent cheaply", "Packets are faster than electricity", "Routers can't read big files"], answer: 1, explain: "Small packets let many conversations share a link and mean only the missing piece needs resending if something is lost." },
      { q: "What does a router do?", options: ["Stores websites", "Connects different networks and forwards packets toward their destination", "Turns names into addresses", "Provides Wi-Fi passwords"], answer: 1, explain: "Routers sit between networks and pass packets along, one hop at a time." },
    ],
    takeaways: [
      "A network is connected nodes exchanging data over links.",
      "Clients ask, servers answer. 'Server' is a role, not a type of box.",
      "Data travels in small, individually addressed packets.",
      "Routers connect networks; the internet is a network of networks.",
    ],
    terms: ["network", "node", "link", "client", "server", "packet", "lan", "router", "internet", "ping"],
  },

  // ------------------------------------------------------------------- 2
  {
    id: "ip-addresses",
    number: 2,
    title: "IP Addresses",
    minutes: 20,
    summary: "How every device gets an address, and what the /24 means.",
    objectives: [
      "Read an IPv4 address and explain its four parts",
      "Spot private vs public addresses",
      "Explain what a subnet and a /24 prefix are",
      "Predict when traffic stays inside the LAN and when it goes through a router",
    ],
    sections: [
      {
        heading: "Every packet needs an address",
        blocks: [
          { kind: "p", text: "For a packet to arrive, the network needs to know where it's going. Every device gets an [[ip address]], and every packet carries two of them: the **source** (who sent it) and the **destination** (where it's going)." },
          { kind: "p", text: "The most common kind is [[ipv4]]. An IPv4 address is four numbers separated by dots, like `10.0.1.10`. Each number is between 0 and 255, because each one is stored in 8 bits (one byte). Four bytes make 32 bits, which allows about 4.3 billion addresses." },
          { kind: "callout", tone: "real", title: "Running out", text: "4.3 billion sounds like a lot, but the world ran out of fresh IPv4 addresses years ago. That's why IPv6 exists, with addresses like 2001:db8::1 and vastly more space. The ideas in this course apply to both." },
        ],
      },
      {
        heading: "Network part and host part",
        blocks: [
          { kind: "p", text: "An IP address has two halves, like a postal address has a street and a house number. The first part names the network (the street). The rest names the specific device on it (the house)." },
          { kind: "diagram", id: "ip-anatomy", caption: "In 10.0.1.10/24, the first 24 bits (10.0.1) name the network and the last 8 bits (.10) name the device." },
          { kind: "p", text: "Where does the split happen? That's what the slash number tells you. It's called the [[cidr|prefix length]]. `/24` means the first 24 bits are the network part. Since each number is 8 bits, /24 means **the first three numbers** name the network." },
          { kind: "p", text: "All addresses that share the same network part form a [[subnet]]. So `10.0.1.10` and `10.0.1.11` are on the same /24 subnet (both start with 10.0.1), but `10.0.0.1` is not." },
          { kind: "table", head: ["Address", "Prefix", "Network part", "Same subnet as 10.0.1.10/24?"], rows: [
            ["10.0.1.11", "/24", "10.0.1", "Yes"],
            ["10.0.1.200", "/24", "10.0.1", "Yes"],
            ["10.0.0.1", "/24", "10.0.0", "No"],
            ["172.16.0.20", "/24", "172.16.0", "No"],
          ] },
          { kind: "callout", tone: "tip", text: "A /24 subnet holds 256 addresses (.0 to .255). Two are reserved (.0 names the network itself and .255 is for broadcast), leaving 254 for devices." },
        ],
      },
      {
        heading: "Private and public addresses",
        blocks: [
          { kind: "p", text: "Some address ranges are reserved for internal use. These [[private address|private addresses]] work inside your own network but are never routed across the internet:" },
          { kind: "table", head: ["Private range", "Written as", "Common use"], rows: [
            ["10.0.0.0 to 10.255.255.255", "10.0.0.0/8", "Companies"],
            ["172.16.0.0 to 172.31.255.255", "172.16.0.0/12", "Companies, cloud"],
            ["192.168.0.0 to 192.168.255.255", "192.168.0.0/16", "Home routers"],
          ] },
          { kind: "p", text: "Everything else is a [[public address]], reachable from anywhere. Your home router has one public address and gives every device inside a private one. It swaps between them as traffic goes in and out." },
        ],
      },
      {
        heading: "The company's three subnets",
        blocks: [
          { kind: "diagram", id: "company-map", caption: "The lab network: the office LAN (10.0.1.0/24), the DMZ servers (172.16.0.0/24), and the public internet." },
          { kind: "list", items: [
            "**Office LAN, 10.0.1.0/24:** Laptop A (.10), Laptop B (.11), the AI Agent Host (.20) and the Office Router (.1).",
            "**DMZ, 172.16.0.0/24:** the company's Web Server (.20) and DNS Server (.53). A DMZ is a separate zone for servers that outsiders are allowed to reach.",
            "**Internet:** public addresses like the News Site at 93.184.216.34.",
          ] },
        ],
      },
      {
        heading: "Same subnet, or through a router?",
        blocks: [
          { kind: "p", text: "Here is the decision every device makes for every packet it sends:" },
          { kind: "list", ordered: true, items: [
            "Is the destination on **my own subnet**? Then deliver it directly across the LAN. In an office that means through a [[switch]], which passes packets along without changing them.",
            "If not, send it to my [[default gateway]], the router, and let it figure out the rest.",
          ] },
          { kind: "p", text: "In the lab, the box labelled Office Router also contains the office switch (most small-office boxes do both). Laptop A to Laptop B is switched. Laptop A to the News Site is routed. In Lesson 5 you'll see how to *prove* which one happened, using a number every packet carries." },
          { kind: "callout", tone: "warn", title: "When an address doesn't exist", text: "If you send to an address that no device has, nothing answers. In the lab you'll see an 'unreachable' error. On a real network you'd usually just get silence and a timeout." },
        ],
      },
    ],
    lab: {
      intro: "Use ping to reach a neighbour on your own subnet, a server across the internet, and an address that doesn't exist. Type any IP into the 'To' box.",
      tools: ["ping"],
      from: "laptop-a",
      to: "10.0.1.11",
      speed: 0.02,
      steps: [
        { text: "Ping **Laptop B (10.0.1.11)**, your neighbour on the same subnet.", hint: "Same /24: both addresses start with 10.0.1. Look at the 'ttl=' in the reply line. Remember that number." },
        { text: "Ping the **News Site (93.184.216.34)**, out on the internet.", hint: "This one leaves the subnet, so it goes through the Office Router, the Firewall and the ISP Router. Compare the ttl= value with the last one." },
        { text: "Ping **10.0.1.99**, an address no device on the network has.", hint: "Type 10.0.1.99 into the 'To' box. It's on your subnet, but nobody lives there." },
      ],
    },
    quiz: [
      { q: "How many bits are in an IPv4 address?", options: ["8", "16", "32", "128"], answer: 2, explain: "Four numbers of 8 bits each: 32 bits. (IPv6 uses 128.)" },
      { q: "Which address is private?", options: ["8.8.8.8", "93.184.216.34", "192.168.1.20", "185.220.101.66"], answer: 2, explain: "192.168.0.0/16 is one of the three private ranges, used by most home routers." },
      { q: "Are 10.0.1.10/24 and 10.0.2.10/24 on the same subnet?", options: ["Yes, both start with 10", "No, the network parts 10.0.1 and 10.0.2 differ", "Only if they're both laptops", "It depends on the router"], answer: 1, explain: "With /24, the first three numbers are the network part. 10.0.1 and 10.0.2 are different networks." },
      { q: "A laptop wants to reach an address outside its subnet. Where does it send the packet?", options: ["Directly to the destination", "To its default gateway (the router)", "To the DNS server", "Nowhere, it can't"], answer: 1, explain: "Anything off the local subnet goes to the default gateway, which forwards it onward." },
      { q: "What does /24 tell you?", options: ["The network has 24 devices", "The first 24 bits are the network part", "The address expires in 24 hours", "It uses port 24"], answer: 1, explain: "The prefix length says how many bits, counted from the left, name the network." },
    ],
    takeaways: [
      "IPv4 addresses are 32 bits, written as four numbers from 0 to 255.",
      "The prefix (/24) splits an address into network part and host part.",
      "Same subnet means direct delivery; anything else goes to the default gateway.",
      "10.x, 172.16 to 31.x and 192.168.x are private; everything else is public.",
    ],
    terms: ["ip address", "ipv4", "subnet", "cidr", "private address", "public address", "default gateway", "switch"],
  },

  // ------------------------------------------------------------------- 3
  {
    id: "packets-and-layers",
    number: 3,
    title: "Packets and Layers",
    minutes: 20,
    summary: "What's actually inside a packet, and why networking is built in layers.",
    objectives: [
      "Explain the difference between a header and a payload",
      "Name the four layers of the TCP/IP model and what each one does",
      "Describe encapsulation using the envelope analogy",
      "Open real packets and identify DNS, TCP and HTTP inside them",
    ],
    sections: [
      {
        heading: "Envelopes inside envelopes",
        blocks: [
          { kind: "p", text: "A packet has two parts. The [[header]] is the label on the outside: addresses, sizes, flags. The [[payload]] is the content being delivered. It's exactly like a letter: the envelope has the addresses written on it, and the letter is inside." },
          { kind: "p", text: "Here's the clever part: the payload can itself be *another* packet with its own header. Networking stacks envelopes inside envelopes. This is called [[encapsulation]]." },
          { kind: "diagram", id: "packet-layers", caption: "One web request, encapsulated: the HTTP message goes inside a TCP segment, which goes inside an IP packet." },
        ],
      },
      {
        heading: "Why layers?",
        blocks: [
          { kind: "p", text: "Getting data across the world involves many separate problems: physically sending bits, finding the way across networks, making sure nothing is lost, and understanding what the data means. Instead of one giant program solving everything, networking splits the work into [[layer|layers]]. Each layer does one job and trusts the layer below it to do its own." },
          { kind: "table", head: ["Layer", "Job", "Examples", "Header adds"], rows: [
            ["Application", "What the data means", "HTTP, DNS, SSH, MCP", "Method, path, query name..."],
            ["Transport", "Which program, and reliable delivery", "TCP, UDP", "Ports, sequence numbers, flags"],
            ["Internet", "Which machine, across networks", "IP, ICMP", "Source and destination IP, TTL"],
            ["Link", "Sending bits on one physical link", "Ethernet, Wi-Fi", "Hardware addresses"],
          ] },
          { kind: "callout", tone: "real", title: "OSI vs TCP/IP", text: "You may also hear about the 7-layer OSI model. It splits some of these layers further and is great for vocabulary ('a layer 7 problem'), but the 4-layer TCP/IP model above is how the internet is actually built." },
          { kind: "p", text: "The magic of layering is that each layer can change independently. Your browser doesn't care if you're on Wi-Fi or a cable. A router doesn't care if the packet carries a web page or an email. It only reads the IP header." },
        ],
      },
      {
        heading: "The headers you'll see in the lab",
        blocks: [
          { kind: "p", text: "**IP header** (internet layer): `src` and `dst` addresses, `ttl` (more on that in Lesson 5) and the total length. Every packet has one." },
          { kind: "p", text: "**Transport header**: either [[tcp]] or [[udp]]. Both add **ports**, which say which program should get the data (Lesson 6). TCP also adds sequence numbers and flags like `SYN` and `ACK` so it can guarantee delivery. UDP adds almost nothing: fast, simple, no guarantees." },
          { kind: "p", text: "**Application data**: what the programs are actually saying. A [[dns]] query asks \"what is the address of intranet.corp?\". An [[http]] request says \"GET / please\"." },
          { kind: "p", text: "One more protocol you've already used: [[icmp]]. Ping uses ICMP, which sits directly inside IP and is used for diagnostics and error messages rather than carrying app data." },
        ],
      },
      {
        heading: "One page load, many packets",
        blocks: [
          { kind: "p", text: "Loading a single web page involves several different kinds of packets: a DNS question and answer to find the server's address, TCP packets to open a connection, HTTP packets carrying the request and the page, and more TCP packets to close up. You'll trace that whole journey step by step in Lesson 7. For now, catch a few and look inside." },
          { kind: "callout", tone: "tip", text: "The lab starts at 100x slow motion. Press Load page, then Pause the moment you see a dot, and click it. If you miss one, just load the page again." },
        ],
      },
    ],
    lab: {
      intro: "Load a page and catch its packets in the act. Each one you open shows its layers from the outside in: IP first, then transport, then application.",
      tools: ["browse"],
      from: "laptop-a",
      url: "http://intranet.corp/",
      speed: 0.01,
      steps: [
        { text: "Load **http://intranet.corp/** from Laptop A.", hint: "Press Load page in the Browse tool. The first purple dot is DNS, the grey/green ones are TCP and HTTP." },
        { text: "Open a **DNS** packet (purple).", hint: "DNS happens first. Pause right after pressing Load page and click the purple dot. Look for the 'DNS' layer and the 'qname' field." },
        { text: "Open a **TCP packet with the SYN flag**, the first packet of a connection.", hint: "Right after DNS, Laptop A sends a SYN to the Web Server. In the TCP layer, check the 'flags' field." },
        { text: "Open a packet with an **HTTP** layer inside.", hint: "After the handshake, the request goes out ('GET /') and the page comes back. Look for an HTTP layer under TCP." },
      ],
    },
    quiz: [
      { q: "In the envelope analogy, what is the header?", options: ["The letter inside", "The writing on the outside of the envelope", "The stamp only", "The mailbox"], answer: 1, explain: "Headers are the labels outside: who it's from, where it's going, and how to handle it." },
      { q: "Which layer adds source and destination IP addresses?", options: ["Application", "Transport", "Internet", "Link"], answer: 2, explain: "The internet layer (IP) handles machine-to-machine addressing across networks." },
      { q: "Which layer adds port numbers?", options: ["Application", "Transport", "Internet", "Link"], answer: 1, explain: "TCP and UDP, the transport layer, add ports to say which program gets the data." },
      { q: "What is encapsulation?", options: ["Encrypting data", "Wrapping data in headers layer by layer", "Compressing packets", "Splitting files"], answer: 1, explain: "Each layer wraps what it gets from the layer above in its own header." },
      { q: "A router forwards a packet. Which header does it mainly need to read?", options: ["HTTP", "TCP", "IP", "DNS"], answer: 2, explain: "Routers work at the internet layer. They read the destination IP and decide where to send the packet next." },
    ],
    takeaways: [
      "Every packet is headers plus payload.",
      "Layers wrap each other: application data inside TCP/UDP inside IP.",
      "IP gets packets to the right machine; TCP/UDP ports get them to the right program.",
      "Routers mostly read only the IP header.",
    ],
    terms: ["header", "payload", "encapsulation", "layer", "tcp", "udp", "dns", "http", "icmp"],
  },

  // ------------------------------------------------------------------- 4
  {
    id: "latency-bandwidth-loss",
    number: 4,
    title: "Latency, Bandwidth and Loss",
    minutes: 20,
    summary: "Why 'the internet is slow' can mean three completely different things.",
    objectives: [
      "Explain the difference between latency and bandwidth",
      "Calculate a round-trip time from link latencies",
      "Explain propagation, serialization and queueing delay",
      "See what packet loss does to a connection",
    ],
    sections: [
      {
        heading: "Fast is two different things",
        blocks: [
          { kind: "p", text: "People say a connection is \"fast\" or \"slow\", but that hides two separate properties. [[latency|Latency]] is how *long* it takes one packet to get somewhere. [[bandwidth|Bandwidth]] is how *much* data can flow per second." },
          { kind: "diagram", id: "latency-bandwidth", caption: "A pipe: its length is latency, its width is bandwidth. A long, wide pipe moves lots of water, but each drop still takes a while to arrive." },
          { kind: "callout", tone: "analogy", title: "The truck full of hard drives", text: "A truck carrying 1,000 hard drives across the country has enormous bandwidth (petabytes per trip!) and terrible latency (days). A text message has tiny bandwidth needs and needs low latency. Different jobs care about different things." },
          { kind: "p", text: "Video calls and games need **low latency**. Downloads and streaming need **high bandwidth**. A satellite link can have great bandwidth and awful latency at the same time." },
        ],
      },
      {
        heading: "Where delay comes from",
        blocks: [
          { kind: "p", text: "Every time a packet crosses a link, it picks up delay from three sources:" },
          { kind: "list", ordered: true, items: [
            "[[propagation delay|Propagation delay]]: the time for the signal to physically travel the cable. Light in fiber covers about 200 km per millisecond, so physics alone makes London to New York take around 28 ms one way.",
            "[[serialization delay|Serialization delay]]: the time to push all the packet's bits onto the wire. A 1,500 byte packet on a 100 Mbps link takes 0.12 ms. On a 1 Mbps link it takes 12 ms.",
            "[[queueing|Queueing delay]]: time spent waiting in line behind other packets. A link can only send one packet at a time, so a busy link builds a queue.",
          ] },
          { kind: "p", text: "The numbers printed on each cable in the lab are its propagation delay. Serialization and queueing are calculated by the engine as packets actually flow." },
        ],
      },
      {
        heading: "Round-trip time",
        blocks: [
          { kind: "p", text: "Ping measures [[rtt|round-trip time]]: there and back. For a quiet network, RTT is roughly the sum of the link latencies on the path, doubled." },
          { kind: "diagram", id: "rtt", caption: "Laptop A to the News Site: 2 + 1 + 20 + 18 = 41 ms each way, so about 82 ms round trip." },
          { kind: "code", text: "Laptop A -> Office Router    2 ms\nOffice Router -> Firewall    1 ms\nFirewall -> ISP Router      20 ms\nISP Router -> News Site     18 ms\n                           -----\none way                     41 ms\nround trip (x2)             82 ms" },
          { kind: "callout", tone: "tip", text: "Being able to predict an RTT before you measure it is a superpower. When the real number is much higher than the prediction, something is queueing or retrying. That's your clue." },
        ],
      },
      {
        heading: "Packet loss",
        blocks: [
          { kind: "p", text: "Sometimes packets simply never arrive: a damaged cable, radio interference, or a router so overloaded it throws packets away. That's [[packet loss]]." },
          { kind: "p", text: "For ping, a lost packet shows up as a timeout. For a TCP download, loss is sneakier: TCP notices the gap and resends the missing piece. The download still completes, it just gets slower. That's why users report a lossy link as \"slow\" rather than \"broken\"." },
          { kind: "callout", tone: "real", title: "How much loss is bad?", text: "Even 1% loss noticeably hurts TCP throughput and makes video calls stutter. 10% feels badly broken. Healthy wired networks lose almost nothing." },
        ],
      },
    ],
    lab: {
      intro: "Measure the path to the News Site, then deliberately damage the Firewall to ISP Router cable and watch the numbers change. Click a cable on the map to edit it.",
      tools: ["ping", "cable"],
      from: "laptop-a",
      to: "93.184.216.34",
      speed: 0.02,
      steps: [
        { text: "Ping the **News Site** (4 pings). Does the average match the 82 ms you calculated?", hint: "The summary line at the end of the ping shows 'avg rtt'. It should be just over 82 ms." },
        { text: "Click the **20 ms cable** (Firewall to ISP Router), raise its latency to **100 ms or more**, then ping again.", hint: "Each extra millisecond on that cable is paid twice per round trip, once each way. Predict the new RTT before you ping." },
        { text: "Set that cable's latency back to 20 ms and add **packet loss** (try 40%), then ping with **Count = 10**.", hint: "Some pings time out. Check the loss % in the summary line. It's usually higher than 40%, because both the request and the reply have to survive the lossy cable: 0.6 x 0.6 = only 36% of pings make it." },
        { text: "Repair the cable (**0% loss**) and run a clean **10-ping** test with **0% loss** and RTT back near 82 ms.", hint: "Set loss to 0% and latency to 20 ms, then ping with Count = 10." },
      ],
    },
    quiz: [
      { q: "Latency is best described as...", options: ["How much data fits per second", "How long a packet takes to arrive", "How many packets are lost", "The width of the cable"], answer: 1, explain: "Latency is time. Bandwidth is capacity." },
      { q: "A path has one-way link latencies of 5, 10 and 15 ms. Roughly what RTT do you expect?", options: ["15 ms", "30 ms", "60 ms", "150 ms"], answer: 2, explain: "5 + 10 + 15 = 30 ms one way, doubled for the round trip: 60 ms." },
      { q: "Which delay grows when a link is busy?", options: ["Propagation", "Serialization", "Queueing", "None of them"], answer: 2, explain: "Packets wait in line behind others. Propagation depends on distance; serialization on packet size and link speed." },
      { q: "A TCP download runs over a link with 5% loss. What most likely happens?", options: ["It fails immediately", "It completes, but slower, because lost pieces are resent", "It's corrupted", "Nothing, TCP ignores loss"], answer: 1, explain: "TCP detects the gaps and retransmits, so data arrives complete but more slowly." },
      { q: "Which activity cares most about low latency?", options: ["Downloading a large game update", "A video call", "Backing up photos overnight", "Streaming a movie with buffering"], answer: 1, explain: "Real-time conversations need replies quickly. Bulk transfers mainly need bandwidth." },
    ],
    takeaways: [
      "Latency is time; bandwidth is capacity. They're independent.",
      "Delay = propagation + serialization + queueing, at every hop.",
      "RTT is roughly twice the sum of one-way link latencies.",
      "TCP hides loss by resending, which turns loss into slowness.",
    ],
    terms: ["latency", "bandwidth", "rtt", "propagation delay", "serialization delay", "queueing", "packet loss"],
  },

  // ------------------------------------------------------------------- 5
  {
    id: "routing-and-ttl",
    number: 5,
    title: "Routing and TTL",
    minutes: 20,
    summary: "How packets find their way, and the counter that stops them wandering forever.",
    objectives: [
      "Explain what a router decides for each packet",
      "Explain what TTL is and why it exists",
      "Map a path using increasing TTL values, like traceroute",
      "See routing fail when a link goes down",
    ],
    sections: [
      {
        heading: "One hop at a time",
        blocks: [
          { kind: "p", text: "No router knows the whole path to the destination. Each one only decides the **next step**. A router looks at a packet's destination IP, checks its [[routing table]], and sends the packet out of whichever link leads closer. Each of these steps is called a [[hop]]." },
          { kind: "callout", tone: "analogy", title: "Road signs, not a map", text: "Driving across a country with no map, you follow signs at each junction: 'Berlin, this way'. Each junction only knows the next direction. Routers work the same way." },
          { kind: "table", head: ["Office Router's table (simplified)", "Send to"], rows: [
            ["10.0.1.0/24 (office)", "Deliver directly (switched)"],
            ["172.16.0.0/24 (DMZ)", "Firewall"],
            ["Anything else", "Firewall (default route)"],
          ] },
        ],
      },
      {
        heading: "TTL: the packet's self-destruct counter",
        blocks: [
          { kind: "p", text: "What if routers were misconfigured and sent a packet round in a circle? It would loop forever, using up links. To prevent that, every IP packet carries a [[ttl]] (time to live) counter." },
          { kind: "list", items: [
            "The sender sets it, usually to 64 (Linux, macOS) or 128 (Windows).",
            "Every router that forwards the packet lowers it by 1.",
            "If a router lowers it to 0, it throws the packet away and sends an ICMP **'time exceeded'** message back to the sender, saying who it is.",
          ] },
          { kind: "diagram", id: "hops-ttl", caption: "A packet sent with TTL 64 reaches the News Site with TTL 61 after three routers. Sent with TTL 2, it dies at the Firewall." },
          { kind: "p", text: "Remember Lesson 2? The ping reply from Laptop B had ttl=64, untouched, because it was switched inside the LAN. The reply from the News Site had ttl=61: three routers on the way back. TTL lets you count hops." },
        ],
      },
      {
        heading: "Traceroute: TTL as a tool",
        blocks: [
          { kind: "p", text: "Engineers turned that safety feature into a mapping tool. [[traceroute|Traceroute]] sends a probe with TTL 1: the first router kills it and replies, revealing itself. Then TTL 2: the second router replies. Then 3, and so on, until the destination answers." },
          { kind: "code", text: "$ traceroute 93.184.216.34\n 1  10.0.1.1       4 ms    (Office Router)\n 2  10.0.0.1       6 ms    (Firewall)\n 3  203.0.113.1   46 ms    (ISP Router)\n 4  93.184.216.34 82 ms    (News Site)" },
          { kind: "p", text: "Each time shown is a full round trip to that hop, which is why it's double the one-way cable latencies you added up in Lesson 4." },
          { kind: "callout", tone: "real", text: "Real traceroute sends UDP probes on Linux and macOS and ICMP on Windows (tracert), but the TTL trick is identical. In the lab you'll do it by hand with ping." },
        ],
      },
      {
        heading: "When a route disappears",
        blocks: [
          { kind: "p", text: "If a link goes down, routers recalculate their routes. If there's another path, traffic shifts to it. If there isn't, the destination becomes unreachable. This network has only one way out to the internet, so cutting the Firewall to ISP cable cuts the whole office off." },
          { kind: "callout", tone: "warn", title: "Single points of failure", text: "Real companies usually have two internet connections and redundant routers for exactly this reason. One cable shouldn't be able to take a business offline." },
        ],
      },
    ],
    lab: {
      intro: "Trace the path to the News Site by hand, one TTL at a time, then break the route and fix it.",
      tools: ["ping", "cable"],
      from: "laptop-a",
      to: "93.184.216.34",
      speed: 0.02,
      steps: [
        { text: "Ping the News Site with **TTL = 1**. Which router answers?", hint: "Set TTL to 1 and Count to 1. Look for 'From 10.0.1.1 ... Time to live exceeded' in the console." },
        { text: "Now **TTL = 2**. Which router is second?", hint: "The packet survives the first router (TTL drops to 1) and dies at the next one." },
        { text: "Now **TTL = 3**.", hint: "This one gets through the firewall and dies at the ISP's router. With TTL = 4 it would reach the News Site." },
        { text: "Click the **Firewall to ISP Router** cable, **cut it**, and ping the News Site again.", hint: "Set TTL back to 64. With the only route gone, Laptop A's packets have nowhere to go." },
        { text: "**Reconnect** the cable and get a successful ping through.", hint: "Click the cable again and press Reconnect cable. Routes are recalculated immediately." },
      ],
    },
    quiz: [
      { q: "What does a router decide for each packet?", options: ["The whole path to the destination", "Only the next hop", "Whether the data is safe", "Which port to use"], answer: 1, explain: "Each router only picks the next step, based on its routing table." },
      { q: "Why does TTL exist?", options: ["To encrypt packets", "To stop packets looping forever if routing goes wrong", "To measure bandwidth", "To pick a port"], answer: 1, explain: "Every router lowers TTL by one, so a looping packet eventually dies." },
      { q: "A ping reply arrives with ttl=61, and the replier started at 64. How many routers did it pass?", options: ["1", "3", "61", "64"], answer: 1, explain: "64 minus 61 equals 3 routers, each lowering TTL by one." },
      { q: "You send a packet with TTL 2. Who sends back 'time exceeded'?", options: ["The destination", "The first router", "The second router", "Nobody"], answer: 2, explain: "The first router lowers it to 1 and forwards it. The second lowers it to 0, drops it and reports back." },
      { q: "How does traceroute discover each router?", options: ["It asks a central map server", "It sends probes with TTL 1, 2, 3... and records who replies", "It reads routing tables directly", "It uses DNS"], answer: 1, explain: "Each TTL value makes a different router expire the probe and reveal itself." },
    ],
    takeaways: [
      "Routers forward hop by hop using routing tables. Nobody holds the full map.",
      "TTL drops by one per router; at zero the packet dies and the sender is told.",
      "Traceroute maps a path by deliberately expiring probes at each hop.",
      "If the only path breaks, the destination becomes unreachable.",
    ],
    terms: ["hop", "routing table", "ttl", "traceroute"],
  },

  // ------------------------------------------------------------------- 6
  {
    id: "ports-and-services",
    number: 6,
    title: "Ports and Services",
    minutes: 20,
    summary: "One IP address, many programs: how data reaches the right one.",
    objectives: [
      "Explain what a port is and why one IP needs many of them",
      "Recognise well-known ports for common services",
      "Tell open, closed and filtered ports apart",
      "See a firewall change what the outside world can reach",
    ],
    sections: [
      {
        heading: "The building and its doors",
        blocks: [
          { kind: "p", text: "An IP address gets a packet to the right **machine**. But a server runs many programs at once: a web server, an SSH server, maybe a database. How does an arriving packet know which program it's for?" },
          { kind: "p", text: "That's what a [[port]] is: a number from 0 to 65535 in the TCP or UDP header that picks the program. If the IP address is the building, the port is the door." },
          { kind: "diagram", id: "ports", caption: "The Web Server has one IP address and several doors. Only the doors with a program behind them are open." },
          { kind: "p", text: "An IP address plus a port, written like `172.16.0.20:80`, is called a [[socket]]. A connection is really between two sockets." },
        ],
      },
      {
        heading: "Well-known ports",
        blocks: [
          { kind: "p", text: "Services agree on standard numbers so clients know which door to knock on. These [[well-known port|well-known ports]] are below 1024:" },
          { kind: "table", head: ["Port", "Protocol", "Service"], rows: [
            ["22", "TCP", "SSH (remote login)"],
            ["53", "UDP (and TCP)", "DNS"],
            ["80", "TCP", "HTTP (web)"],
            ["443", "TCP", "HTTPS (encrypted web)"],
            ["3306", "TCP", "MySQL database"],
          ] },
          { kind: "p", text: "The client side uses an [[ephemeral port]]: a random high number (often 49152 to 65535) picked just for that one conversation. Look at any TCP packet in the lab: one side is 80, the other is something like 52739." },
          { kind: "callout", tone: "tip", text: "Ports are per protocol: TCP port 53 and UDP port 53 are different doors. DNS mostly uses UDP 53." },
        ],
      },
      {
        heading: "Open, closed and filtered",
        blocks: [
          { kind: "p", text: "To connect, a TCP client sends a [[syn]] packet to a port. What comes back tells you a lot:" },
          { kind: "table", head: ["Result", "What came back", "What it means"], rows: [
            ["Open", "SYN-ACK", "A program is listening. The connection can go ahead."],
            ["Closed", "RST", "The machine is there, but nothing is listening on that port."],
            ["Filtered", "Nothing", "Something in the way, usually a firewall, silently dropped the SYN."],
          ] },
          { kind: "p", text: "Closed and filtered look the same to a user (\"can't connect\") but mean very different things. A [[rst|RST]] proves the machine exists and answered. Silence means you never reached it at all." },
        ],
      },
      {
        heading: "Firewalls decide who reaches which door",
        blocks: [
          { kind: "p", text: "A [[firewall]] sits between networks and checks every new connection against its rules: source, destination, protocol, port. The company firewall here allows the internet to reach the Web Server on ports 80 and 22 only, and drops everything else." },
          { kind: "p", text: "So the *same* port can look different depending on where you stand. From inside the office, port 3306 on the Web Server is **closed** (the server answers RST). From the internet, it's **filtered** (the firewall drops the SYN before the server ever sees it)." },
          { kind: "callout", tone: "warn", title: "Why attackers scan ports", text: "Every open port is a running program that strangers can talk to, and every program can have bugs. Attackers scan for open ports first. Defenders keep the list short. You'll see what a scan looks like in the logs in the Defend scenario 'Knock Knock'." },
        ],
      },
    ],
    lab: {
      intro: "Use the Port check tool to knock on doors. It sends a SYN and reports open, closed or filtered based on what comes back.",
      tools: ["port"],
      from: "laptop-a",
      fromChoices: ["laptop-a", "laptop-b", "unknown"],
      speed: 0.1,
      steps: [
        { text: "From Laptop A, check **port 80** on the **Web Server** (172.16.0.20).", hint: "That's the web server's main door. Expect a SYN-ACK." },
        { text: "From Laptop A, check **port 3306** on the Web Server.", hint: "3306 is MySQL. This server doesn't run a database, so expect a RST." },
        { text: "Check **port 80** on the **DNS Server** (172.16.0.53).", hint: "Same port, different machine. The DNS server only runs DNS on UDP 53." },
        { text: "Switch 'From' to the **Unknown Host** (the internet) and check **port 3306** on the Web Server again.", hint: "Compare with step 2. The answer changes because of the firewall, not the server." },
      ],
    },
    quiz: [
      { q: "If an IP address is a building, a port is...", options: ["The street", "A door to a specific program", "The building's height", "The mailman"], answer: 1, explain: "The IP finds the machine; the port picks the program on it." },
      { q: "Which port does plain HTTP normally use?", options: ["22", "53", "80", "443"], answer: 2, explain: "80 is HTTP. 443 is HTTPS, 22 is SSH, 53 is DNS." },
      { q: "You send a SYN and get a RST back. The port is...", options: ["Open", "Closed", "Filtered", "Encrypted"], answer: 1, explain: "A RST means the machine answered but nothing listens on that port." },
      { q: "You send a SYN and get no answer at all. Most likely...", options: ["The port is open", "The port is closed", "A firewall dropped it (filtered)", "The server is too fast"], answer: 2, explain: "Silence usually means something dropped the packet before it reached a listening program." },
      { q: "Why might port 3306 look closed from inside but filtered from outside?", options: ["The server lies", "The firewall drops outside traffic before it reaches the server", "Ports change over time", "Inside uses UDP"], answer: 1, explain: "From inside, the server itself answers RST. From outside, the firewall drops the SYN first." },
    ],
    takeaways: [
      "IP finds the machine; the port finds the program.",
      "Well-known ports: 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS.",
      "SYN-ACK = open, RST = closed, silence = filtered.",
      "Firewalls change what a port looks like depending on where you stand.",
    ],
    terms: ["port", "socket", "well-known port", "ephemeral port", "syn", "rst", "firewall"],
  },

  // ------------------------------------------------------------------- 7
  {
    id: "page-load-journey",
    number: 7,
    title: "What Happens When You Load a Page",
    minutes: 25,
    summary: "Put it all together: follow one page load from name to bytes and back.",
    objectives: [
      "List, in order, the steps of loading a web page",
      "Explain the TCP three-way handshake",
      "Connect every step to a layer and a protocol from this track",
      "Catch each stage of a real page load in the act",
    ],
    sections: [
      {
        heading: "The famous interview question",
        blocks: [
          { kind: "p", text: "\"What happens when you type a URL and press Enter?\" is one of the most common technical interview questions, because the answer touches almost everything in this track. Here's the journey for `http://intranet.corp/` from Laptop A." },
          { kind: "diagram", id: "page-load", caption: "The full journey: DNS lookup, TCP handshake, HTTP request and response, then teardown." },
        ],
      },
      {
        heading: "Step 1: Find the address (DNS)",
        blocks: [
          { kind: "p", text: "The browser has a name, `intranet.corp`, but packets need an IP address. So the laptop sends a [[dns]] query over UDP port 53 to the company DNS server: \"What is the A record for intranet.corp?\" The server answers `172.16.0.20`." },
          { kind: "p", text: "The laptop caches the answer for a while (30 seconds in this lab, often minutes or hours in real life) so the next page load can skip this step." },
        ],
      },
      {
        heading: "Step 2: Open a connection (TCP handshake)",
        blocks: [
          { kind: "p", text: "HTTP runs on TCP, and TCP needs a connection before any data moves. Opening one takes three packets, the [[handshake]]:" },
          { kind: "list", ordered: true, items: [
            "**SYN**: the laptop says \"I'd like to connect to port 80, and I'll number my bytes starting from X.\"",
            "**SYN-ACK**: the server says \"Yes, and I'll number mine starting from Y. I got your X.\"",
            "**ACK**: the laptop says \"Got your Y.\" The connection is open.",
          ] },
          { kind: "p", text: "Both sides now agree on starting numbers. From here on, every byte is numbered and acknowledged. That's how TCP spots anything missing and resends it." },
          { kind: "callout", tone: "tip", text: "The handshake costs one full round trip before any real data moves. That's one reason latency matters so much for web pages." },
        ],
      },
      {
        heading: "Step 3: Ask and receive (HTTP)",
        blocks: [
          { kind: "p", text: "Now the browser sends the [[http]] request through the connection: `GET /` with `Host: intranet.corp`. The server replies with a status code (`200 OK` means success, `404` means not found) and the page itself." },
          { kind: "p", text: "The page is about 8 KB, too big for one packet, so TCP splits it into several segments of up to 1,460 bytes each. The laptop acknowledges them as they arrive and reassembles them in order." },
        ],
      },
      {
        heading: "Step 4: Say goodbye (FIN)",
        blocks: [
          { kind: "p", text: "When the response is complete, the connection is closed politely with [[fin|FIN]] packets: \"I'm done sending.\" The firewall sees the FIN and logs the finished connection, including how many bytes went each way. You'll use exactly those logs in Defend mode to spot data being stolen." },
        ],
      },
      {
        heading: "Every layer, in one page load",
        blocks: [
          { kind: "table", head: ["Step", "Protocol", "Layer", "Lesson"], rows: [
            ["Find the address", "DNS over UDP 53", "Application / Transport", "3, 6"],
            ["Reach the server's network", "IP routing, TTL", "Internet", "2, 5"],
            ["Open the connection", "TCP handshake to port 80", "Transport", "6, 7"],
            ["Request and receive", "HTTP", "Application", "3, 7"],
            ["Close", "TCP FIN", "Transport", "7"],
          ] },
          { kind: "callout", tone: "real", title: "In the real world: HTTPS", text: "Real sites use HTTPS on port 443. It adds one more step after the TCP handshake: a TLS handshake that sets up encryption, so nobody in the middle can read the page. Everything else on this list stays the same." },
        ],
      },
    ],
    lab: {
      intro: "Load intranet.corp at 100x slow motion and catch every stage of the journey. Any order is fine. Pause, click, and read each packet.",
      tools: ["browse"],
      from: "laptop-a",
      url: "http://intranet.corp/",
      speed: 0.01,
      steps: [
        { text: "Load **http://intranet.corp/** and get a 200 response.", hint: "Press Load page and watch the whole thing play out once without pausing." },
        { text: "Catch the **DNS query** (purple, going out from Laptop A).", hint: "DNS answers are cached for 30 simulated seconds. If no purple dot appears, try http://news.example/ instead, or press Reset lab." },
        { text: "Catch the **SYN**: the very first TCP packet, with only the SYN flag.", hint: "It's right after the DNS answer. In the TCP layer, flags should say exactly 'SYN'." },
        { text: "Catch the **HTTP request** (the one with a 'method' field).", hint: "It travels from Laptop A to the Web Server just after the handshake." },
        { text: "Catch a **FIN** packet closing the connection.", hint: "The last packets of the page load. Look for FIN in the TCP flags." },
      ],
    },
    quiz: [
      { q: "What happens first when you load http://intranet.corp/?", options: ["The TCP handshake", "A DNS lookup to find the IP address", "The HTTP GET", "The FIN"], answer: 1, explain: "You need the server's IP address before you can connect to it, unless it's already cached." },
      { q: "What are the three packets of the TCP handshake, in order?", options: ["SYN, ACK, FIN", "SYN, SYN-ACK, ACK", "GET, 200, FIN", "DNS, SYN, HTTP"], answer: 1, explain: "SYN asks, SYN-ACK agrees and acknowledges, ACK confirms." },
      { q: "Which port does the browser connect to for plain HTTP?", options: ["22", "53", "80", "A random high port"], answer: 2, explain: "The server listens on 80. The browser's own side uses a random ephemeral port." },
      { q: "The 8 KB page arrives in several TCP segments. Why?", options: ["Each segment is a different file", "Packets have a maximum size, so TCP splits big data", "HTTP requires it", "To confuse attackers"], answer: 1, explain: "Links carry packets of limited size (about 1,500 bytes), so larger data is split and reassembled." },
      { q: "What does HTTPS add to this journey?", options: ["A second DNS lookup", "A TLS handshake for encryption after the TCP handshake", "UDP instead of TCP", "Nothing"], answer: 1, explain: "HTTPS adds a TLS handshake so the HTTP inside is encrypted. The rest of the journey is the same." },
    ],
    takeaways: [
      "Page load = DNS lookup, TCP handshake, HTTP request/response, FIN.",
      "The handshake is SYN, SYN-ACK, ACK and costs one round trip.",
      "Big responses are split into segments and reassembled by TCP.",
      "HTTPS adds a TLS handshake on top; the rest stays the same.",
    ],
    terms: ["handshake", "fin", "dns", "http", "tcp"],
  },
];
