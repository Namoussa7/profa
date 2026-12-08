package com.profa.job;

import jakarta.persistence.*;
import java.time.*;
import java.util.*;

@Entity
@Table(name = "applications")
public class Application {
    @Id @GeneratedValue(strategy = GenerationType.UUID) UUID id;
    UUID jobId;
    /** Teacher's user id. */
    UUID teacherId;
    /** NEW, REVIEWING, SHORTLISTED, INTERVIEW, HIRED, REJECTED. */
    String status = "NEW";
    String coverLetter;
    /** File name of the PDF cover letter, null when none was attached. */
    String coverLetterName;
    Instant createdAt = Instant.now();

    /** Interview planned by the school (status INTERVIEW). */
    Instant interviewAt;
    /** SCHOOL (at the school's address), OTHER (place given), ONLINE (link shared in KalanLink messages). */
    String interviewMode;
    String interviewPlace;
    String interviewNote;
    /** Teacher's answer: PENDING, ACCEPTED, RESCHEDULE. */
    String interviewResponse;
    String interviewResponseNote;

    Instant hiredAt;
    LocalDate startDate;

    @Transient String jobTitle;
    @Transient String teacherName;
    @Transient UUID teacherProfileId;
    @Transient String schoolName;
    /** School's user id, so the teacher can write to it through KalanLink. */
    @Transient UUID schoolUserId;

    public UUID getId(){return id;}
    public UUID getJobId(){return jobId;} public void setJobId(UUID v){jobId=v;}
    public UUID getTeacherId(){return teacherId;} public void setTeacherId(UUID v){teacherId=v;}
    public String getStatus(){return status;} public void setStatus(String v){status=v;}
    public String getCoverLetter(){return coverLetter;} public void setCoverLetter(String v){coverLetter=v;}
    public String getCoverLetterName(){return coverLetterName;} public void setCoverLetterName(String v){coverLetterName=v;}
    public Instant getCreatedAt(){return createdAt;}
    public Instant getInterviewAt(){return interviewAt;} public void setInterviewAt(Instant v){interviewAt=v;}
    public String getInterviewMode(){return interviewMode;} public void setInterviewMode(String v){interviewMode=v;}
    public String getInterviewPlace(){return interviewPlace;} public void setInterviewPlace(String v){interviewPlace=v;}
    public String getInterviewNote(){return interviewNote;} public void setInterviewNote(String v){interviewNote=v;}
    public String getInterviewResponse(){return interviewResponse;} public void setInterviewResponse(String v){interviewResponse=v;}
    public String getInterviewResponseNote(){return interviewResponseNote;} public void setInterviewResponseNote(String v){interviewResponseNote=v;}
    public Instant getHiredAt(){return hiredAt;} public void setHiredAt(Instant v){hiredAt=v;}
    public LocalDate getStartDate(){return startDate;} public void setStartDate(LocalDate v){startDate=v;}
    public String getJobTitle(){return jobTitle;} public void setJobTitle(String v){jobTitle=v;}
    public String getTeacherName(){return teacherName;} public void setTeacherName(String v){teacherName=v;}
    public UUID getTeacherProfileId(){return teacherProfileId;} public void setTeacherProfileId(UUID v){teacherProfileId=v;}
    public String getSchoolName(){return schoolName;} public void setSchoolName(String v){schoolName=v;}
    public UUID getSchoolUserId(){return schoolUserId;} public void setSchoolUserId(UUID v){schoolUserId=v;}
}
