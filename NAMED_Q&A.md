# NAMED Q&A

This Q&A is based on `CAPSTONE PROJECT 1.docx` as the primary source of truth. Because of that, the content below follows the document's project identity and scope for **SwiftPress: A Cloud-Based Print-to-Pick Up Management System with Automated File Processing for Printing Shops in Manila**, not just the current in-progress app.

## Introduction / Background

### Q1. Kung may mga online printing services naman na, bakit kailangan pa ng SwiftPress website?
**Best Rebuttal:** SwiftPress is not being proposed merely because "may website" ang system. It is needed because the problem being solved is localized and operational: manual pricing, long physical queues, USB-based file transfer, lack of real-time order tracking, and workflow inefficiency in university-area printing shops in Sta. Mesa, Manila. Existing online printing services may offer remote ordering, but they do not necessarily address the day-to-day problems of nearby printing shops that handle urgent student documents, walk-in customers, local pickup, manual cost estimation, and malware risks from removable media. SwiftPress is a specialized print-to-pick-up platform designed for that exact environment.

### Q2. Bakit hindi na lang Facebook Messenger, email, or Google Drive ang gamitin instead of building a dedicated web system?
**Best Rebuttal:** Those tools can send files, but they do not function as an integrated print management system. Messenger, email, and Google Drive do not automatically analyze document attributes, compute printing costs, organize jobs into a queue, support structured order tracking, or centralize administrative workflow. SwiftPress goes beyond file transfer by combining submission, automated file processing, cloud storage, queue monitoring, payment review, and order release into one controlled platform. In short, generic tools transmit files, but SwiftPress manages the entire service process.

### Q3. Bakit capstone-worthy ang problem na ito at hindi lang simpleng inconvenience sa print shop?
**Best Rebuttal:** The issue is larger than inconvenience because it combines operational inefficiency, service management, and cybersecurity risk. The document shows that current workflows cause pricing inconsistencies, congestion during peak academic periods, lost productivity, and exposure to USB-borne malware. These are systemic problems that affect both business operations and customer safety. A capstone is justified because the proposed solution requires the integration of cloud computing, automated document parsing, digital queuing, secure storage, and an administrative dashboard into one working system.

### Q4. Bakit Sta. Mesa, Manila at university districts ang focus ng study?
**Best Rebuttal:** Sta. Mesa is an appropriate focus because it is a high-demand environment where printing remains essential for students and professionals. The area experiences recurring surges in document printing during midterms, finals, and project deadlines, making inefficiencies more visible and measurable. Focusing on one localized environment also strengthens the study because the problem context, user behavior, and workflow conditions are clearly defined instead of being generalized too early across unrelated business settings.

### Q5. Bakit kasama ang cybersecurity sa background ng study kung printing service naman ang topic?
**Best Rebuttal:** Cybersecurity is part of the printing problem because traditional file submission in local shops heavily depends on USB flash drives. The document clearly identifies removable media as a vector for shortcut viruses, autorun malware, and file-borne threats that can compromise both customer files and shop computers. Since SwiftPress replaces risky physical file transfer with secure cloud-based uploads, cybersecurity is not a side issue. It is one of the core reasons the system is necessary.

## Statement of the Problem (SOP)

### Q6. Talaga bang serious problem ang manual cost estimation kung sanay naman na ang staff sa pag-compute?
**Best Rebuttal:** Yes, because familiarity does not eliminate inefficiency and error. Even experienced staff still need to spend time checking page count, color distribution, and formatting requirements for every order. That repeated manual process slows down service and increases the possibility of inconsistent pricing and financial discrepancies, especially during peak periods. The problem is not whether staff can do it, but whether the process is scalable, accurate, and sustainable under heavy demand.

### Q7. Bakit research problem ang lack of tracking and queuing, hindi ba customer service issue lang iyan?
**Best Rebuttal:** It is a research problem because it directly affects workflow design, customer flow, and resource management. Without a digital queue and tracking mechanism, customers are forced into a "wait-and-see" setup that causes overcrowding, wasted time, and reduced productivity. This is not just about courtesy or better updates; it is about designing a system that restructures how print requests are received, monitored, and released in a high-traffic environment.

### Q8. Paano naging system problem ang USB dependence? Hindi ba puwedeng maging maingat na lang ang users?
**Best Rebuttal:** User caution alone is not enough when the workflow itself depends on a risky transfer method. As long as the system relies on removable media, every transaction introduces another exposure point for malware, corrupted files, or damaged shop devices. That makes USB dependence a process-level vulnerability, not just an individual user mistake. SwiftPress addresses the root cause by changing the submission channel from physical media to secure cloud-based upload.

### Q9. Paano magkakaugnay ang tatlong research questions sa SOP?
**Best Rebuttal:** The three questions are connected through one workflow. The first question addresses automated document analysis for accurate pricing. The second addresses transaction and queue efficiency through remote submission and process optimization. The third addresses secure file transfer by reducing USB-based risks. Together, they solve the complete service problem: inaccurate pricing, inefficient workflow, and unsafe file handling.

### Q10. Kung gumagana naman ang current manual setup ng mga print shop, ano talaga ang failure na gustong i-solve ng study?
**Best Rebuttal:** The study does not claim that the shops are nonfunctional; it argues that the current setup is inefficient, error-prone, stressful, and risky. A system can still "work" while producing long lines, inconsistent pricing, unnecessary waiting, and malware exposure. The failure being solved is not total collapse but the inability of traditional workflows to meet the speed, security, and service expectations of a digitally ready university community.

## Objectives of the Study

### Q11. Realistic ba ang objectives ninyo for a capstone project?
**Best Rebuttal:** Yes, because the objectives are broad in impact but controlled in scope. The study focuses on a defined workflow: web-based submission, automated document analysis, secure cloud storage, order management, job batching, and ISO/IEC 25010 evaluation. It does not claim fully automated printer control, full business ERP functions, or automatic banking integration. The bounded scope makes the project technically challenging but still feasible for capstone implementation.

### Q12. Bakit importanteng i-automate ang page count at color distribution?
**Best Rebuttal:** These two attributes directly influence pricing accuracy and processing speed. If they remain manually checked, the same bottlenecks and human errors continue. By automating page count and color distribution analysis, SwiftPress reduces repetitive admin work, gives customers faster estimates, and improves pricing consistency. This objective directly answers the primary issue identified in the SOP.

### Q13. Bakit kailangang parehong may registered users at walk-in users?
**Best Rebuttal:** The document's target environment includes both digitally prepared customers and urgent walk-in customers. If the system only supports registered online users, it excludes a major portion of actual print shop traffic. If it only supports walk-ins, it fails to maximize the benefit of remote submission. Supporting both user types makes SwiftPress more practical and more aligned with real shop operations in university areas.

### Q14. Bakit kailangan pa ng admin dashboard at job batching? Hindi ba puwede nang basic order submission lang?
**Best Rebuttal:** Basic submission solves only the front-end problem of receiving files. It does not solve the back-end problem of how staff manage high-volume requests efficiently. The admin dashboard is necessary for monitoring orders, verifying payments, updating statuses, and accessing files in one place. Job batching adds operational value by grouping similar print jobs for better resource use and faster turnaround. Without these features, the system would digitize intake but leave the workflow bottleneck unresolved.

### Q15. Bakit usability, reliability, at security ang binigyang-diin sa evaluation?
**Best Rebuttal:** Those quality attributes directly match the project's core claims. Usability matters because customers and staff must be able to use the system easily during time-sensitive transactions. Reliability matters because order tracking, file handling, and administrative actions must work consistently. Security matters because the study explicitly addresses USB-related malware risks and secure cloud-based file submission. These criteria are therefore not arbitrary; they are aligned with the exact problems the project intends to solve.

## Significance of the Study

### Q16. Sino ang pinakaunang makikinabang sa system, at paano ninyo maipapakitang significant iyon?
**Best Rebuttal:** The immediate beneficiaries are customers and print shop staff because they experience the operational pain points directly. Customers benefit through remote submission, reduced waiting time, and safer file transfer. Staff benefit through automated document analysis, organized queue handling, and lower manual workload. The significance is visible in reduced congestion, improved pricing consistency, faster transaction flow, and better control of orders during peak demand.

### Q17. Paano naging significant ang system sa print shop owners beyond convenience?
**Best Rebuttal:** For owners, the value is operational and strategic. SwiftPress can reduce pricing discrepancies, streamline order handling, improve staff productivity, and create a more professional service model. It also lowers dependence on vulnerable local storage and unstructured file handling. These improvements affect efficiency, service quality, customer trust, and potentially profitability, so the significance extends beyond simple convenience.

### Q18. Ano ang significance ng study sa academic community?
**Best Rebuttal:** The study is significant to the academic community because the target users are students and school-adjacent customers who regularly depend on urgent printing services. By reducing waiting time, overcrowding, and unsafe USB file transfers, SwiftPress supports a more efficient and secure academic environment. It helps students focus on deadlines and coursework instead of losing time in physical queues or risking file corruption through removable media.

### Q19. Kung localized lang ang pilot implementation, paano magiging meaningful ang contribution nito sa future researchers and developers?
**Best Rebuttal:** A localized pilot does not weaken the contribution; it makes the findings more grounded. Future researchers and developers can use the study as a concrete reference for cloud-based service systems that combine file processing, queue management, and administrative workflow. The technical architecture, documented methods, and evaluation results can serve as a foundation for scaling, adaptation, or comparative studies in other SME and service-based environments.

### Q20. Bakit significant pa rin ang project kahit hindi nito kino-cover ang buong business operation ng printing shop?
**Best Rebuttal:** The significance of a system should be judged by how well it solves the specific problem it set out to address. SwiftPress does not attempt to replace all business functions such as payroll, inventory, or accounting because that would dilute the capstone scope. Its significance lies in solving the most urgent and recurring service pain points: secure file submission, automated cost-related analysis, queue organization, order tracking, and administrative control. By focusing on the core workflow, the project delivers a more credible and useful intervention.

## Quick Positioning Line for Defense

If asked for a one-line summary, you can say:

**SwiftPress is necessary not because printing needs another website, but because university-area printing shops need a specialized web-based workflow that solves manual pricing, long queues, unsafe USB transfers, and disorganized order management in one localized system.**
