// Publications and academic content
export const publications = [
  {
    title: "ConVeRT: Verifying Offline VLM Constraints for Weather-Aware Driving Policy Fine-Tuning",
    venue: "WACV 2027 UrbanState Workshop",
    type: "Accepted Workshop Paper",
    link: "https://arxiv.org/abs/2612.04460",
    description: "This work tests whether vision-language models can propose driving constraints offline for fine-tuning a reinforcement-learning planner in simulated rain and darkness.",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2027
  },
  {
    title: "From Prediction to Design: Using Context-Aware Graph Neural Networks and Explainable AI to Anticipate Transfer-of-Control",
    venue: "2026 SAE World Congress",
    type: "SAE Technical Paper",
    link: "https://doi.org/10.4271/2026-01-0049",
    description: "This work presents a context-aware framework that fuses driver behavior, vehicle kinematics, and the surrounding environment to classify driver-initiated transfers of control and predict their timing. A hierarchical graph neural network supports prediction, while explainable AI reveals how behavioral and contextual cues evolve before transitions between manual driving and partial automation.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling", "System Applications"],
    year: 2026
  },
  {
    title: "Large-Language-Model-Agent-Enabled Analysis of Semi-Structured Interviews: Comparing Driver Experience Across Partial Automation Systems",
    venue: "Proceedings of the Human Factors and Ergonomics Society Annual Meeting",
    type: "Conference Proceeding",
    link: "https://doi.org/10.1177/10711813261475249",
    description: "This study uses a large-language-model-agent-enabled workflow to analyze semi-structured interviews and compare driver experiences across partial automation systems. The work connects scalable qualitative analysis with human-factors questions about how drivers understand, use, and evaluate vehicle automation.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling"],
    year: 2026
  },
  {
    title: "Precision Camera Calibration for AI-Powered Traffic Surveillance at Urban Intersections",
    venue: "2026 7th International Conference on Artificial Intelligence, Robotics, and Control (AIRC)",
    type: "Conference Proceeding",
    link: "https://doi.org/10.1109/AIRC69745.2026.11631486",
    description: "This paper addresses camera calibration for AI-based traffic monitoring at urban intersections.",
    scope_tags: ["Sensing & Evaluation"],
    year: 2026
  },
  {
    title: "Design, Implementation, and Evaluation of an Innovative Vehicle-Powertrain Eco-Operation System for Plug-In Hybrid Electric Buses",
    venue: "2025 IEEE Conference on Technologies for Sustainability (SusTech)",
    type: "Conference Proceeding",
    link: "/doc/eco_operation_pheb.pdf",
    description: "This paper presents a Connected Eco-Bus system that co-optimizes the vehicle dynamics and powertrain controls of a plug-in hybrid electric bus (PHEB) to improve its energy efficiency. The system is evaluated through both simulation and Dynamometer-in-the-Loop testing, and the results show that it can achieve energy efficiency improvements of up to 32.4%.",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2025
  },
  {
    title: "A Review of Personalization in Driving Behavior: Dataset, Modeling, and Validation",
    venue: "IEEE Transactions on Intelligent Vehicles",
    type: "Journal",
    link: "/doc/review_personalization.pdf",
    description: "This paper provides a systematic review of personalization in driving behavior. It proposes a taxonomy to categorize personalized driving behaviors and surveys relevant datasets, modeling methodologies, and validation techniques. The paper emphasizes the need for intelligent vehicles to adapt to the complex and heterogeneous behaviors of human drivers to create a safe and efficient traffic environment.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling", "System Applications"],
    year: 2025
  },
  {
    title: "Driver Behavior in Response to Forward Collision Warnings Considering Driving Context",
    venue: "Human Factors and Ergonomics Society Annual Meeting (HFES)",
    type: "Conference Proceeding",
    link: "/doc/fcw_warning.pdf",
    description: "This study investigates driver behavior in response to forward collision warnings (FCWs) in various driving contexts. The findings suggest that the severity of FCW alerts is associated with the driving environment, and that integrating more contextual information into FCW systems could enhance their performance and reduce unnecessary alerts.",
    scope_tags: ["Behavior Modeling", "System Applications"],
    year: 2024
  },
  {
    title: "Inverse Reinforcement Learning and Gaussian Process Regression-based Real-time Framework for Personalized Adaptive Cruise Control",
    venue: "2023 IEEE 26th International Conference on Intelligent Transportation Systems (ITSC)",
    type: "Conference Proceeding",
    link: "/doc/real_time_pacc_with_gpr.pdf",
    description: "This paper proposes a real-time framework for Personalized Adaptive Cruise Control (P-ACC) that uses Inverse Reinforcement Learning (IRL) and Gaussian Process Regression (GPR) to learn a driver's car-following preferences and adapt to their real-time feedback. The proposed framework is shown to reduce driver intervention in automatic control systems by up to 70.9% in human-in-the-loop simulation experiments.",
    scope_tags: ["Behavior Modeling", "System Applications"],
    year: 2023
  },
  {
    title: "End-to-End Spatio-Temporal Attention-Based Lane-Change Intention Prediction from Multi-Perspective Cameras",
    venue: "2023 IEEE Intelligent Vehicles Symposium (IV)",
    type: "Conference Proceeding",
    link: "/doc/attention_based_lane_change.pdf",
    description: "This paper presents a spatio-temporal attention-based neural network that predicts driver lane-change intention by fusing video from in-cabin and forward-facing cameras. The model, which leverages a CNN-RNN architecture with a multi-head self-attention mechanism, achieves high accuracy in real-time, providing a more proactive approach to driver assistance.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling"],
    year: 2023
  },
  {
    title: "Driver Digital Twin for Online Prediction of Personalized Lane-Change Behavior",
    venue: "IEEE Internet of Things Journal",
    type: "Journal",
    link: "/doc/dt_lane_change.pdf",
    description: "This paper develops a driver digital twin (DDT) for online prediction of personalized lane-change behavior in a mixed traffic environment. The DDT is deployed on a vehicle-edge-cloud architecture and is shown to be able to recognize lane-change intention 6 seconds in advance and improve prediction accuracy by 27.8% compared to a general model.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling", "System Applications"],
    year: 2023
  },
  {
    title: "Bi-Level Fleet Dispatching Strategy for Battery-Electric Trucks: A Real-World Case Study",
    venue: "Sustainability",
    type: "Journal",
    link: "/doc/bi_level_bet_dispatching.pdf",
    description: "This paper proposes a bi-level strategy for dispatching a fleet of battery-electric trucks. The strategy uses routing zone partitioning and metaheuristic-based vehicle routing to solve large-scale dispatching problems with pickup and delivery. The proposed strategy is shown to reduce travel distance and time significantly in a real-world case study.",
    scope_tags: ["System Applications"],
    year: 2023
  },
  {
    title: "Real-time Learning of Driving Gap Preference for Personalized Adaptive Cruise Control",
    venue: "2023 IEEE International Conference on Systems, Man, and Cybernetics (SMC)",
    type: "Conference Proceeding",
    link: "/doc/real_time_pacc.pdf",
    description: "This paper proposes a real-time learning framework for Personalized Adaptive Cruise Control (P-ACC) that incorporates driver feedback to adapt the car-following behavior. The framework uses Inverse Reinforcement Learning (IRL) to learn a driver's preferences from historical data and then uses real-time driver feedback to update the model. The proposed method is shown to reduce driver intervention by up to 62.8% in human-in-the-loop simulation experiments.",
    scope_tags: ["Behavior Modeling", "System Applications"],
    year: 2023
  },
  {
    title: "Robotic Competitions to Design Future Transport Systems: The Case of JRC AUTOTRAC 2020",
    venue: "Transportation Research Record",
    type: "Journal",
    link: "/doc/autotrac.pdf",
    description: "This paper discusses the use of robotic competitions to design and test future transport systems. It presents the case of the JRC AUTOTRAC 2020, the first European robotic traffic competition for automated miniature vehicles. The competition aimed to engage a broader community in designing and testing solutions for improving traffic flow using connected and automated vehicles (CAVs).",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2023
  },
  {
    title: "Online Prediction of Lane Change with a Hierarchical Learning-Based Approach",
    venue: "2022 IEEE International Conference on Robotics and Automation (ICRA)",
    type: "Conference Proceeding",
    link: "/doc/hierarchical_lane_change.pdf",
    description: "This paper proposes a hierarchical learning-based approach for online lane-change prediction in a mixed traffic environment. The method uses a Long-Short Term Memory (LSTM) network for decision prediction and Inverse Reinforcement Learning (IRL) for trajectory prediction. The proposed system is validated on a human-in-the-loop simulation platform and is shown to be able to predict lane changes 3 seconds in advance with high accuracy.",
    scope_tags: ["Behavior Modeling", "Sensing & Evaluation"],
    year: 2022
  },
  {
    title: "Personalized Car Following for Autonomous Driving with Inverse Reinforcement Learning",
    venue: "2022 IEEE International Conference on Robotics and Automation (ICRA)",
    type: "Conference Proceeding",
    link: "/doc/personalized_car_following.pdf",
    description: "This paper proposes a Personalized Adaptive Cruise Control (P-ACC) system that learns a driver's car-following preferences from historical data using Inverse Reinforcement Learning (IRL). The P-ACC system is shown to improve the accuracy of reproducing real-world driving profiles by up to 36.5% and reduce the takeover frequency by up to 93.4% compared to the Intelligent Driver Model (IDM).",
    scope_tags: ["Behavior Modeling", "System Applications"],
    year: 2022
  },
  {
    title: "Real-time Adaptive Background Subtraction for Traffic Scenarios at Signalized Intersections Based on Roadside Fish-eye Cameras",
    venue: "2022 IEEE 25th International Conference on Intelligent Transportation Systems (ITSC)",
    type: "Conference Proceeding",
    link: "/doc/real_time_adaptive_background_subtraction.pdf",
    description: "This paper proposes a hierarchical adaptive background subtraction (BS) method for detecting moving and stationary objects at signalized intersections using roadside fish-eye cameras. The proposed method is shown to outperform existing BS algorithms in both simulation and real-world environments.",
    scope_tags: ["Sensing & Evaluation"],
    year: 2022
  },
  {
    title: "Corridor-Wise Eco-Friendly Cooperative Ramp Management System for Connected and Automated Vehicles",
    venue: "Sustainability",
    type: "Journal",
    link: "/doc/corridor_ramp_management.pdf",
    description: "This paper proposes a hierarchical, eco-friendly, cooperative ramp management system for connected and automated vehicles (CAVs). The system uses a stratified ramp metering algorithm to coordinate ramp inflow rates and a model predictive control (MPC)-based algorithm for speed control of individual CAVs. The proposed system is shown to improve mobility and energy efficiency compared to conventional ramp metering and no-control scenarios.",
    scope_tags: ["System Applications"],
    year: 2021
  },
  {
    title: "Connected Vehicle-Based Advanced Detection of Slow-Down Events on Freeways",
    venue: "2021 IEEE International Intelligent Transportation Systems Conference (ITSC)",
    type: "Conference Proceeding",
    link: "/doc/cav_slow_down.pdf",
    description: "This paper proposes and investigates two real-time prediction algorithms for slow-down events on freeways, based on high-resolution information from connected vehicles. The algorithms are shown to be able to predict slow-down events on average 3.51 seconds before they occur in high-density traffic.",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2021
  },
  {
    title: "Shared Automated Mobility with Demand-Side Cooperation: A Proof-of-Concept Microsimulation Study",
    venue: "Sustainability",
    type: "Journal",
    link: "/doc/ride_sharing_simulation.pdf",
    description: "This paper proposes a demand-side cooperative shared automated mobility (DC-SAM) service framework to assess the mobility and sustainability impacts of shared automated mobility services. A case study on a New York City network shows that the proposed DC-SAM service can significantly reduce the operating costs of shared automated vehicles (SAVs) and improve customer service.",
    scope_tags: ["System Applications"],
    year: 2021
  },
  {
    title: "Vehicle Dispatching and Scheduling Algorithms for Battery Electric Heavy-Duty Truck Fleets Considering En-route Opportunity Charging",
    venue: "2021 IEEE Conference on Technologies for Sustainability",
    type: "Conference Proceeding",
    link: "/doc/ant_dispatching_bev.pdf",
    description: "This paper proposes a bi-level hierarchical method to optimize the dispatch of battery-electric trucks for pickup and delivery. The method considers factors like en-route opportunity charging, time windows, and real-time traffic conditions to reduce the operational cost of the fleet.",
    scope_tags: ["System Applications"],
    year: 2021
  },
  {
    title: "Development of Eco-Friendly Ramp Control for Connected and Automated Electric Vehicles",
    venue: "National Center for Sustainable Transportation",
    type: "Technical Report",
    link: "/doc/cav_ramp_tech_report.pdf",
    description: "This report proposes a hierarchical ramp merging system for connected and automated electric vehicles (CAEVs) that uses a centralized optimal control-based approach to smooth merging flow and improve system-wide mobility. The system is shown to improve mobility by up to 115% compared to conventional ramp metering, although this does not always translate to reduced energy consumption.",
    scope_tags: ["System Applications"],
    year: 2020
  },
  {
    title: "Optimal Control-Based Eco-Ramp Merging System for Connected and Automated Electric Vehicles",
    venue: "2020 IEEE Intelligent Vehicles Symposium (IV)",
    type: "Conference Proceeding",
    link: "/doc/cav_ramp.pdf",
    description: "This paper proposes a hierarchical ramp merging system for connected and automated vehicles (CAVs) that uses a centralized optimal control-based approach to generate cooperative maneuvers and control ramp inflow rate. The system is shown to improve mobility by up to 147% and fuel savings by 47% compared to conventional ramp metering.",
    scope_tags: ["System Applications"],
    year: 2020
  },
  {
    title: "Review on connected and automated vehicles based cooperative eco-driving strategies",
    venue: "Journal of Traffic and Transportation Engineering",
    type: "Journal",
    link: "/doc/cav_review.pdf",
    description: "This paper reviews the research progress of cooperative eco-driving strategies for connected and automated vehicles (CAVs). It analyzes the influence of vehicle, driver, traffic network, and social factors on the energy consumption of CAVs, and discusses five representative eco-driving scenarios. The paper also identifies the limitations of existing research and points out future research directions.",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2020
  },
  {
    title: "Dyno-in-the-Loop: An Innovative Hardware-in-the-Loop Development and Testing Platform for Emerging Mobility Technologies",
    venue: "SAE Technical Paper",
    type: "Technical Paper",
    link: "/doc/dyno_in_the_loop.pdf",
    description: "This paper proposes a dynamometer-in-the-loop (DiL) development and testing platform for emerging mobility technologies. The platform integrates a test vehicle, chassis dynamometer, and traffic simulation to evaluate the environmental impacts of these technologies. A case study of a connected eco-operation system for a plug-in hybrid electric bus (PHEB) shows that the system can save more than 13% of fuel and reduce electricity consumption by 2%.",
    scope_tags: ["Sensing & Evaluation", "System Applications"],
    year: 2020
  },
  {
    title: "Developing a Data-driven Modularized Model for a Plug-in Hybrid Electric Bus (PHEB) for Connected and Automated Vehicle Applications",
    venue: "2020 IEEE 23rd International Conference on Intelligent Transportation Systems",
    type: "Conference Proceeding",
    link: "/doc/lstm_truck_modeling.pdf",
    description: "This paper presents a data-driven modularized modeling approach for a plug-in hybrid electric bus (PHEB) for connected and automated vehicle (CAV) applications. The model is composed of several modules, each representing a physical component of the PHEB, and each module is modeled using a Long Short-term Memory (LSTM) network. The model is trained and validated using data from extensive dynamometer-in-the-loop (DiL) testing.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling"],
    year: 2020
  },
  {
    title: "The State-of-the-Art of Coordinated Ramp Control with Mixed Traffic Conditions",
    venue: "2019 IEEE Intelligent Transportation Systems Conference (ITSC)",
    type: "Conference Proceeding",
    link: "/doc/review_of_cav_ramp_in_mixed_traffic.pdf",
    description: "This paper reviews the state-of-the-art of coordinated ramp control with mixed traffic conditions. It proposes a system architecture for cooperative ramp control in a mixed traffic environment and reviews the key components of the proposed system, including traffic state estimation, ramp metering, driving behavior modeling, and coordination of CAVs.",
    scope_tags: ["Sensing & Evaluation", "Behavior Modeling", "System Applications"],
    year: 2019
  },
];
